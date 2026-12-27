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
import { guard } from "./network";
import { rpc, chain } from "./payments";
import { router, tokens, abi, decimals, pools, poolFor } from "./qwap";
import { validated, type Vault } from "./vaultStorage";
export { storeKey, current, parseBackup, type Vault } from "./vaultStorage";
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
// Retain the existing address and the independent device credential.
export async function changePassword(
  v: Vault,
  currentPassword: string,
  nextPassword: string,
): Promise<Vault> {
  const wallet = await unlock(v, currentPassword);
  const updated = {
    ...v,
    json: await encryptKeystoreJson(wallet, nextPassword),
  };
  const verified = await unlock(updated, nextPassword);
  if (verified.address !== v.address) throw Error();
  return updated;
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
  const wallet = await unlock(v, password).catch(() => {
    throw Error("invalid-password");
  });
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
  const data = await response.json().catch(()=>null);
  if(data?.id===id&&data.error)throw Object.assign(new Error(data.error.message||"Please try again."),{code:data.error.code,rpcFault:true})
  if (response.status >= 500 || response.status === 429) throw Error("QMS RPC unavailable");
  if (!response.ok || !data || data.id !== id || !("result" in data))
    throw Error("Invalid network response. Please try again.");
  return data.result;
}
export type Review = {
  to: string;
  summary: string;
  fields: [string, string][];
  permission: boolean;
  fee: string;
  sign: (
    w: Pick<Wallet, "address" | "signTransaction">,
    authorized: () => boolean,
  ) => Promise<string>;
};
const reject = () => Object.assign(Error("Request cancelled."), { code: 4001 });
export function provider(
  address: string,
  approve: (r: Review, host?: HTMLDialogElement) => Promise<string>,
) {
  let pending = false;
  return async (
    method: string,
    params: unknown[],
    host?: HTMLDialogElement,
  ) => {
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
      const replacing = !!req.replaceHash;
      const validateReplacement = async () => {
        if (!replacing) return;
        const old = await call("eth_getTransactionByHash", [req.replaceHash]);
        if (
          !old ||
          old.hash !== req.replaceHash ||
          old.blockNumber !== null ||
          getAddress(old.from) !== address ||
          BigInt(old.nonce) !== BigInt(req.nonce) ||
          BigInt(req.gasPrice) <= BigInt(old.gasPrice) ||
          BigInt(await call("eth_getTransactionCount", [address, "latest"])) >
            BigInt(req.nonce) ||
          (req.cancel
            ? to !== address || value !== BigInt(0) || data !== "0x"
            : getAddress(old.to) !== to ||
              old.input !== data ||
              BigInt(old.value) !== value)
        )
          throw reject();
      };
      if (!replacing && value === BigInt(0) && data === "0x") throw reject();
      await validateReplacement();
      const { permission, summary, fields } = checkIntent(
        address,
        to,
        data,
        value,
      );
      const [price, gas, n] = await Promise.all([
        call("eth_gasPrice"),
        call("eth_estimateGas", [
          { from: address, to, data, value: req.value },
        ]),
        call("eth_getTransactionCount", [address, "pending"]),
      ]);
      const gasPrice = BigInt(replacing ? req.gasPrice : price),
        gasLimit = replacing
          ? BigInt(req.gas)
          : (BigInt(gas) * BigInt(12)) / BigInt(10),
        nonce = Number(BigInt(replacing ? req.nonce : n));
      if (
        !gasPrice ||
        gasLimit > BigInt(3000000) ||
        gasLimit < BigInt(21000) ||
        !Number.isSafeInteger(nonce)
      ) throw reject();
      if(BigInt(await call("eth_getBalance",[address,"pending"]))<value+gasPrice*gasLimit)
        throw Object.assign(Error("Insufficient balance for amount and network fee."),{beforeSigning:true});
      let used = false;
      return await approve(
        {
          to,
          fields: replacing
            ? [
                [req.cancel ? "Cancel" : "Speed up", "Nonce " + nonce],
                ...fields,
              ]
            : fields,
          summary: replacing
            ? (req.cancel ? "Cancel" : "Speed up") +
              " · Nonce " +
              nonce +
              " · " +
              summary
            : summary,
          permission,
          fee: formatEther(gasLimit * gasPrice),
          sign: async (w, authorized) => {
            if (
              used ||
              w.address !== address ||
              (await call("eth_chainId")) !== chain
            )
              throw reject();
            if (replacing || data !== "0x") await guard();
            await validateReplacement();
            checkIntent(address, to, data, value);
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
        },
        host,
      );
    } finally {
      pending = false;
    }
  };
}

// Recheck transaction semantics in the shared signer as well as before review.
export function checkIntent(
  address: string,
  to: string,
  data: string,
  value: bigint,
) {
  let permission = false;
  let summary = formatEther(value) + " tQMS";
  const fields: [string, string][] = [];
  if (data !== "0x") {
    const parsed = abi.parseTransaction({ data, value });
    if (!parsed) throw reject();
    const args = parsed.args;
    if (parsed.name === "deposit" || parsed.name === "withdraw") {
      const wrap = parsed.name === "deposit";
      if (
        to !== tokens.WQMS ||
        (wrap ? !value : value !== BigInt(0) || !args[0]) ||
        abi.encodeFunctionData(parsed.name, args) !== data
      )
        throw reject();
      fields.push(
        [
          "Send",
          formatEther(wrap ? value : args[0]) + (wrap ? " tQMS" : " WQMS"),
        ],
        [
          "Receive",
          formatEther(wrap ? value : args[0]) + (wrap ? " WQMS" : " tQMS"),
        ],
      );
      summary =
        formatUnits(wrap ? value : args[0], 18) +
        (wrap ? " tQMS → WQMS" : " WQMS → tQMS");
    } else if(parsed.name==="transfer"){
      const symbol=to===tokens.USDT?"USDT":to===tokens.USDC?"USDC":null
      if(!symbol||value!==BigInt(0)||args[1]<=BigInt(0)||args[0]===address||BigInt(args[0])===BigInt(0)||abi.encodeFunctionData("transfer",args)!==data)throw reject()
      summary=formatUnits(args[1],6)+" "+symbol
      fields.push(["Send",summary],["To",args[0]])
    } else if (parsed.name === "approve") {
      const lp = Object.keys(pools).find((k) => pools[k] === to);
      const symbol = lp
        ? lp + " LP"
        : Object.keys(tokens).find((t) => t !== "tQMS" && tokens[t] === to);
      if (
        !symbol ||
        args[0] !== router ||
        value !== BigInt(0) ||
        abi.encodeFunctionData("approve", args) !== data ||
        args[1] >= BigInt(1) << BigInt(192)
      )
        throw reject();
      permission = true;
      fields.push(
        [
          args[1] ? "Spending limit" : "Revoke approval",
          formatUnits(args[1], lp ? 18 : decimals(symbol)) + " " + symbol,
        ],
        ["Spender", router],
      );
      summary =
        "Qwap · " +
        formatUnits(args[1], lp ? 18 : decimals(symbol)) +
        " " +
        symbol +
        " → " +
        router;
    } else {
      if (
        to !== router ||
        abi.encodeFunctionData(parsed.name, args) !== data ||
        args[args.length - 1] <= BigInt(Math.floor(Date.now() / 1000)) ||
        args[args.length - 2] !== address ||
        ![
          "removeLiquidity",
          "removeLiquidityETH",
          "addLiquidityETH",
          "addLiquidity",
          "swapExactETHForTokens",
          "swapExactTokensForETH",
          "swapExactTokensForTokens",
        ].includes(parsed.name)
      )
        throw reject();
      const token = (a: string) => {
        const key = Object.keys(tokens).find(
          (k) => k !== "tQMS" && tokens[k] === a,
        );
        if (!key) throw reject();
        return key;
      };
      const units = (n: bigint, a: string) =>
        formatUnits(n, decimals(a)) + " " + a;
      const native = "tQMS";
      if (parsed.name.startsWith("removeLiquidity")) {
        const nativePair = parsed.name === "removeLiquidityETH",
          i = nativePair ? 1 : 2;
        const a = token(args[0]),
          b = nativePair ? native : token(args[1]);
        if (
          value ||
          !poolFor(a, b) ||
          !args[i] ||
          !args[i + 1] ||
          !args[i + 2] ||
          Number(args[i + 3 + 1]) <= Date.now() / 1000
        )
          throw reject();
        fields.push(
          ["Remove liquidity", formatUnits(args[i], 18) + " LP"],
          [
            "Minimum received",
            units(args[i + 1], a) + " + " + units(args[i + 2], b),
          ],
        );
        summary =
          "Qwap · " +
          formatUnits(args[i], 18) +
          " LP → Min. " +
          units(args[i + 1], a) +
          " + " +
          units(args[i + 2], b);
      } else if (parsed.name === "addLiquidityETH") {
        if (
          !value ||
          !args[1] ||
          !args[2] ||
          !args[3] ||
          !poolFor(token(args[0]), native) ||
          args[2] > args[1] ||
          args[3] > value
        )
          throw reject();
        fields.push(
          [
            "Liquidity",
            units(value, native) + " + " + units(args[1], token(args[0])),
          ],
          [
            "Min.",
            units(args[3], native) + " + " + units(args[2], token(args[0])),
          ],
        );
        summary =
          "Qwap · LP · " +
          units(value, native) +
          " + " +
          units(args[1], token(args[0]));
      } else if (parsed.name === "addLiquidity") {
        if (
          value ||
          !args[4] ||
          !args[5] ||
          args[4] > args[2] ||
          args[5] > args[3] ||
          !poolFor(token(args[0]), token(args[1]))
        )
          throw reject();
        fields.push(
          [
            "Liquidity",
            units(args[2], token(args[0])) +
              " + " +
              units(args[3], token(args[1])),
          ],
          [
            "Min.",
            units(args[4], token(args[0])) +
              " + " +
              units(args[5], token(args[1])),
          ],
        );
        summary =
          "Qwap · LP · " +
          units(args[2], token(args[0])) +
          " + " +
          units(args[3], token(args[1]));
      } else {
        const path = args[args.length - 3].map(token);
        const eth = parsed.name === "swapExactETHForTokens";
        if (eth && path[0] === "WQMS") path[0] = native;
        if (
          parsed.name === "swapExactTokensForETH" &&
          path[path.length - 1] === "WQMS"
        )
          path[path.length - 1] = native;
        if (
          eth !== !!value ||
          (eth && path[0] !== native) ||
          path.length < 2 ||
          path.length > 3 ||
          !args[0] ||
          !args[args.length - 4] ||
          (parsed.name === "swapExactTokensForETH" &&
            path[path.length - 1] !== native) ||
          new Set(path.map((s: string) => tokens[s])).size !== path.length ||
          path.some((s: string, i: number) => i && !poolFor(path[i - 1], s))
        )
          throw reject();
        fields.push(
          ["Send", units(eth ? value : args[0], path[0])],
          [
            "Minimum received",
            units(args[args.length - 4], path[path.length - 1]),
          ],
        );
        summary =
          "Qwap · " +
          units(eth ? value : args[0], path[0]) +
          " → Min. " +
          units(args[args.length - 4], path[path.length - 1]);
      }
    }
  } else if (value < BigInt(0) || (value === BigInt(0) && to !== address))
    throw reject();
  fields.push([to === router ? "Qwap contract" : "Token contract", to]);
  if (data === "0x")
    fields.splice(0, fields.length, ["Send", summary], ["To", to]);
  return { permission, summary, fields };
}
