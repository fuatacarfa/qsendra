import {
  Wallet,
  randomBytes,
  hexlify,
  getAddress,
  encryptKeystoreJson,
  decryptKeystoreJson,
  formatEther,
  formatUnits,
  keccak256,
} from "ethers";
import { rpc, chain } from "./payments";
import { router, tokens, abi, decimals } from "./qwap";
export const storeKey = "qsendra-testnet-v1";
export type Vault = {
  version: "Qsendra-19480-v1";
  address: string;
  json: string;
  device?: { id: string; json: string };
};
export function parseBackup(text: string): Vault {
  if (text.length > 8192) throw Error();
  const v = JSON.parse(text);
  if (v.version !== "Qsendra-19480-v1" || getAddress(v.address) !== v.address)
    throw Error();
  return {
    version: v.version,
    address: v.address,
    json: validated(v.json, v.address),
  };
}
function validated(json: string, address: string) {
  const v = JSON.parse(json),
    c = v.Crypto,
    k = c.kdfparams;
  if (
    v.version !== 3 ||
    v.address !== address.slice(2).toLowerCase() ||
    c.kdf !== "scrypt" ||
    k.n !== 131072 ||
    k.r !== 8 ||
    k.p !== 1 ||
    k.dklen !== 32 ||
    c.cipher !== "aes-128-ctr" ||
    ![c.mac, c.ciphertext, k.salt].every((x) => /^[0-9a-f]{64}$/.test(x)) ||
    !/^[0-9a-f]{32}$/.test(c.cipherparams.iv)
  )
    throw Error();
  return JSON.stringify({
    version: 3,
    address: v.address,
    Crypto: {
      cipher: c.cipher,
      cipherparams: { iv: c.cipherparams.iv },
      ciphertext: c.ciphertext,
      kdf: "scrypt",
      kdfparams: { n: 131072, r: 8, p: 1, dklen: 32, salt: k.salt },
      mac: c.mac,
    },
  });
}
export function current(): Vault | null {
  const text = localStorage.getItem(storeKey);
  if (!text) return null;
  const v = parseBackup(text),
    device = JSON.parse(text).device;
  if (device)
    v.device = { id: device.id, json: validated(device.json, v.address) };
  return v;
}
export async function create(password: string): Promise<Vault> {
  const w = new Wallet(hexlify(randomBytes(32)));
  return {
    version: "Qsendra-19480-v1",
    address: w.address,
    json: await encryptKeystoreJson(w, password),
  };
}
export async function unlock(v: Vault, password: string, device = false) {
  const key = device ? await pass(v.device!.id) : password;
  const data = await decryptKeystoreJson(
    validated(device ? v.device!.json : v.json, v.address),
    key,
  );
  const w = new Wallet(data.privateKey);
  if (w.address !== v.address) throw Error();
  return w;
}
const challenge = () => crypto.getRandomValues(new Uint8Array(32));
async function pass(id: string) {
  const c: any = await navigator.credentials.get({
    publicKey: {
      challenge: challenge(),
      userVerification: "required",
      allowCredentials: [
        {
          type: "public-key",
          id: Uint8Array.from(atob(id), (x) => x.charCodeAt(0)),
        },
      ],
      extensions: {
        prf: {
          eval: { first: new TextEncoder().encode("Qsendra-19480-wallet-v1") },
        },
      } as any,
    },
  });
  const raw = c?.getClientExtensionResults()?.prf?.results?.first;
  if (!raw || raw.byteLength !== 32) throw Error();
  return new Uint8Array(raw);
}
export async function enroll(v: Vault, password: string) {
  const c: any = await navigator.credentials.create({
    publicKey: {
      challenge: challenge(),
      rp: { name: "Qsendra Wallet" },
      user: {
        id: challenge(),
        name: v.address,
        displayName: "Qsendra Testnet",
      },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: {
        userVerification: "required",
        residentKey: "preferred",
      },
      extensions: { prf: {} } as any,
    },
  });
  if (!c?.getClientExtensionResults().prf?.enabled) throw Error();
  const id = btoa(String.fromCharCode(...new Uint8Array(c.rawId))),
    key = await pass(id);
  const wallet = await unlock(v, password);
  return { ...v, device: { id, json: await encryptKeystoreJson(wallet, key) } };
}
let counter = 0;
async function call(method: string, params: unknown[] = []) {
  const id = ++counter;
  const response = await fetch(rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", method, params, id }),
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(20000),
  });
  const data = await response.json();
  if (!response.ok || data.id !== id || data.error || !("result" in data))
    throw Error("QMS RPC unavailable");
  return data.result;
}
export type Review = {
  to: string;
  summary: string;
  permission: boolean;
  fee: string;
  sign: (w: Wallet, authorized: () => boolean) => Promise<string>;
};
const reject = () => Object.assign(Error("Request cancelled."), { code: 4001 });
export function provider(
  address: string,
  approve: (r: Review) => Promise<string>,
) {
  let pending = false;
  return async (method: string, params: unknown[]) => {
    if (method === "eth_accounts") return [address];
    if (
      [
        "eth_chainId",
        "eth_call",
        "eth_getBalance",
        "eth_estimateGas",
        "eth_gasPrice",
        "eth_getTransactionReceipt",
        "eth_getTransactionByHash",
        "eth_getBlockByNumber",
      ].includes(method)
    )
      return call(method, params);
    if (method !== "eth_sendTransaction" || pending) throw reject();
    pending = true;
    try {
      const req = params[0] as any;
      const to = getAddress(req.to),
        data = req.data || "0x",
        value = BigInt(req.value ?? 0);
      if (
        req.from !== address ||
        (req.chainId && req.chainId !== chain) ||
        (await call("eth_chainId")) !== chain
      )
        throw reject();
      let permission = false;
      let summary = formatEther(value) + " tQMS";
      if (data !== "0x") {
        const parsed = abi.parseTransaction({ data, value });
        if (!parsed) throw reject();
        const args = parsed.args;
        if (parsed.name === "approve") {
          const symbol = Object.keys(tokens).find((t) => tokens[t] === to);
          if (
            !symbol ||
            args[0] !== router ||
            value !== BigInt(0) ||
            args[1] <= BigInt(0) ||
            args[1] >= BigInt(1) << BigInt(192)
          )
            throw reject();
          permission = true;
          summary =
            "Qwap · " +
            formatUnits(args[1], decimals(symbol)) +
            " " +
            symbol +
            " → " +
            router;
        } else {
          if (
            to !== router ||
            args[args.length - 2] !== address ||
            ![
              "addLiquidityETH",
              "addLiquidity",
              "swapExactETHForTokens",
              "swapExactTokensForETH",
              "swapExactTokensForTokens",
            ].includes(parsed.name)
          )
            throw reject();
          const token = (a: string) => {
            const key = Object.keys(tokens).find((k) => tokens[k] === a);
            if (!key) throw reject();
            return key;
          };
          const units = (n: bigint, a: string) =>
            formatUnits(n, decimals(a)) + " " + a;
          const native = "tQMS";
          if (parsed.name === "addLiquidityETH") {
            if (!value) throw reject();
            summary =
              "Qwap · LP · " +
              units(value, native) +
              " + " +
              units(args[1], token(args[0]));
          } else if (parsed.name === "addLiquidity") {
            if (value) throw reject();
            summary =
              "Qwap · LP · " +
              units(args[2], token(args[0])) +
              " + " +
              units(args[3], token(args[1]));
          } else {
            const path = args[args.length - 3].map(token);
            const eth = parsed.name === "swapExactETHForTokens";
            if (
              eth !== !!value ||
              (eth && path[0] !== native) ||
              path.length < 2
            )
              throw reject();
            summary =
              "Qwap · " +
              units(eth ? value : args[0], path[0]) +
              " → Min. " +
              units(args[args.length - 4], path[path.length - 1]);
          }
        }
      } else if (value <= BigInt(0)) throw reject();
      const [price, gas, n] = await Promise.all([
        call("eth_gasPrice"),
        call("eth_estimateGas", [req]),
        call("eth_getTransactionCount", [address, "pending"]),
      ]);
      const gasPrice = BigInt(price),
        gasLimit = (BigInt(gas) * BigInt(12)) / BigInt(10),
        nonce = Number(BigInt(n));
      if (
        !gasPrice ||
        gasLimit > BigInt(3000000) ||
        gasLimit < BigInt(21000) ||
        !Number.isSafeInteger(nonce) ||
        BigInt(await call("eth_getBalance", [address, "pending"])) <
          value + gasPrice * gasLimit
      )
        throw reject();
      let used = false;
      return await approve({
        to,
        summary,
        permission,
        fee: formatEther(gasLimit * gasPrice),
        sign: async (w, authorized) => {
          if (
            used ||
            w.address !== address ||
            (await call("eth_chainId")) !== chain
          )
            throw reject();
          if (used || !authorized()) throw reject();
          used = true;
          const signed = await w.signTransaction({
            to,
            data,
            value,
            nonce,
            gasPrice,
            gasLimit,
            chainId: 19480,
            type: 0,
          });
          if (!authorized()) throw reject();
          const hash = keccak256(signed);
          try {
            const sent = await call("eth_sendRawTransaction", [signed]);
            if (sent?.toLowerCase() !== hash) throw Error();
          } catch {
            throw Error("Check wallet activity");
          }
          return hash;
        },
      });
    } finally {
      pending = false;
    }
  };
}
