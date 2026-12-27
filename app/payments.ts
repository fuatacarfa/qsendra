import { recordAmount } from "./locales";
import {asset,rawAmount,tokenTransfer,type Asset,type Stable} from "./requestAssets";
import { getAddress, parseEther, formatEther, ZeroAddress } from "ethers";
export const chain = "0x4c18",
  rpc = "https://rpc.testnet.qms.finance",
  explorer = "https://testnet.qmsscan.io";
export type Tx = {
  token?:Stable;
  from: string;
  to: string;
  hash: string;
  amount: string;
  time: number;
  fee: string;
  status: "Confirmed" | "Failed" | "Pending";
  block?: number;
  observedSeconds?: number;
  data?: string;
  value?: string;
  expires?: number;
  approval?: boolean;
  archived?: boolean;
  previous?: string;
  cancelling?: boolean;
  cancelled?: boolean;
  legacy?: boolean;
  market?: {
    kind: "Swap" | "Liquidity" | "Remove liquidity";
    actual?: boolean;
    original?: string;
    first: string;
    second: string;
    quote: string;
  };
};
export const short = (x: string) => x.slice(0, 6) + "…" + x.slice(-4);
export function address(s: string) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(s) || s === ZeroAddress)
    throw Error("Enter a valid, nonzero wallet address.");
  return getAddress(s);
}
export function units(s: string) {
  if (!/^\d{1,40}(\.\d{1,18})?$/.test(s) || parseEther(s) <= BigInt(0))
    throw Error("Enter a positive amount with up to 18 decimal places.");
  return parseEther(s);
}
export function payment(s:string):{to:string;amount:string;token?:Asset} {
  if (s.startsWith("0x")) return { to: address(s), amount: "" };
  if (
    s.length > 2048 ||
    !s.startsWith(location.origin + "/?") ||
    /[\s#]/.test(s)
  )
    throw Error("Invalid payment link.");
  const u = new URL(s);
  const q = u.searchParams;
  if (
    u.username ||
    u.password ||
    q.getAll("to").length !== 1 ||
    q.getAll("amount").length > 1 ||
    q.getAll("token").length>1 || Array.from(q.keys()).some((k) => k !== "to" && k !== "amount" && k!=="token") ||
    q.get("amount") === ""
  )
    throw Error("Invalid payment link.");
  if (u.origin !== location.origin || u.pathname !== "/")
    throw Error("Use a Qsendra request or a wallet address.");
  const amount = u.searchParams.get("amount") || "";
  const token=asset(q.get("token")??"tQMS");
  if (amount) rawAmount(amount,token);
  return { ...(token==="tQMS"?{}:{token}),amount, to: address(u.searchParams.get("to") || "") };
}
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function save(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
export let internal:
  | ((
      method: string,
      params: unknown[],
      host?: HTMLDialogElement,
    ) => Promise<any>)
  | null = null;
export function setInternalProvider(p: typeof internal) {
  internal = p;
}
export type Injected = {
  request: (args: { method: string; params: unknown[] }) => Promise<any>;
  on?: any;
  removeListener?: any;
};
let chosen: Injected | undefined;
export function selectWallet(provider?: Injected) {
  chosen = provider;
}
export function injected(): Injected | undefined {
  return chosen ?? (window as any).ethereum;
}
export async function request(
  method: string,
  params: unknown[] = [],
  host?: HTMLDialogElement,
) {
  const wallet = injected();
  if (!internal && !wallet)
    throw Error("Wallet changed. Reconnect to QMS Testnet.");
  const operation = internal
    ? internal(method, params, host)
    : wallet!.request({ method, params });
  // Only bound read requests. A signing prompt must never be retried on timeout.
  if (
    !/^eth_(get|call$|accounts$|chainId$|estimateGas$|gasPrice$|blockNumber$)/.test(
      method,
    )
  )
    return operation;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(Error("Unable to refresh. Try again.")),
          12000,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export async function connect() {
  const [selected] = await request("eth_requestAccounts");
  return address(selected);
}
export async function switchNetwork() {
  await request("wallet_switchEthereumChain", [{ chainId: chain }]);
}
export async function addNetwork() {
  await request("wallet_addEthereumChain", [
    {
      chainId: chain,
      chainName: "QMS Testnet",
      nativeCurrency: { name: "QMS", symbol: "QMS", decimals: 18 },
      rpcUrls: [rpc],
      blockExplorerUrls: [explorer],
    },
  ]);
}
export async function check(account: string) {
  if (
    (await request("eth_chainId")) !== chain ||
    address((await request("eth_accounts"))[0]) !== account
  )
    throw Error("Wallet changed. Reconnect to QMS Testnet.");
}
export async function historyPage(account: string, cursor: string) {
  const r = await fetch(
    explorer +
      "/api/v2/addresses/" +
      address(account) +
      "/transactions" +
      cursor,
    { signal: AbortSignal.timeout(12000) },
  );
  if (!r.ok) throw Error("Explorer unavailable");
  const { items, next_page_params } = await r.json();
  const rows: Tx[] = [];
  for (const t of items) {
    if (
      !t.to?.hash ||
      !/^0x[0-9a-f]{64}$/i.test(t.hash) ||
      !t.timestamp ||
      !Number.isFinite(Date.parse(t.timestamp)) ||
      BigInt(t.value) <= BigInt(0)
    )
      continue;
    const from = getAddress(t.from.hash),
      to = getAddress(t.to.hash);
    if (from !== account && to !== account) continue;
    rows.push({
      from,
      to,
      hash: t.hash,
      time: Date.parse(t.timestamp),
      amount: formatEther(t.value),
      fee: t.fee?.value ? formatEther(t.fee.value) : "",
      block: t.block_number ?? t.height,
      status:
        t.status === "ok"
          ? "Confirmed"
          : t.status === "error"
            ? "Failed"
            : "Pending",
    });
  }
  return {
    rows,
    cursor: next_page_params ? "?" + new URLSearchParams(next_page_params) : "",
  };
}
export async function verify(
  t: Tx,
  forceLookup = false,
  reportMissing?: (missing: boolean) => void,
): Promise<Tx> {
  await check(t.from);
  if (t.previous) {
    const original = {
      ...t,
      hash: t.previous,
      previous: undefined,
      cancelling: false,
    };
    const prior = await verify(original, forceLookup);
    if (prior.status !== "Pending") return prior;
  }
  let r = await request("eth_getTransactionReceipt", [t.hash]).catch((e) => {
    if (
      !(t.market || t.approval || t.cancelling || t.legacy) ||
      demo ||
      Number(e?.code) === 4100
    )
      throw e;
    return null;
  });
  if (
    !r &&
    (t.market || t.approval || t.cancelling || t.legacy) &&
    !demo &&
    (forceLookup || t.legacy || Date.now() - t.time > 15000)
  ) {
    const result = await lookupMarket(t.hash, t.from);
    if (!t.previous) reportMissing?.(result.missing);
    r = result.receipt;
  }
  if (!r) return t;
  if (t.cancelling || t.approval || t.legacy) {
    if (
      r.transactionHash?.toLowerCase() !== t.hash.toLowerCase() ||
      address(r.from) !== t.from ||
      (!t.legacy && address(r.to) !== (t.cancelling ? t.from : t.to)) ||
      !["0x0", "0x1"].includes(r.status)
    )
      throw Error("Transaction mismatch");
    return {
      ...t,
      status: r.status === "0x1" ? "Confirmed" : "Failed",
      cancelled: t.cancelling && r.status === "0x1",
      block: Number(r.blockNumber),
      fee:
        r.gasUsed && r.effectiveGasPrice
          ? formatEther(BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice))
          : "",
    };
  }
  if (t.market) {
    if (
      r.transactionHash?.toLowerCase() !== t.hash.toLowerCase() ||
      (r.from && getAddress(r.from) !== t.from) ||
      (r.to && getAddress(r.to) !== getAddress(t.to)) ||
      !["0x0", "0x1"].includes(r.status)
    )
      throw Error("Transaction mismatch");
    return {
      ...t,
      ...(r.status === "0x1" && !demo
        ? await import("./qwap")
            .then((m) => m.settled(t.market!, r.logs))
            .catch(() => ({}))
        : {}),
      block: Number(r.blockNumber),
      status: r.status === "0x1" ? "Confirmed" : "Failed",
      fee:
        r.gasUsed && r.effectiveGasPrice
          ? formatEther(BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice))
          : "",
    };
  }
  // Incomplete receipts must not unlock retry or register a failed transfer.
  if (
    !["0x0", "0x1"].includes(r.status) ||
    !Number.isSafeInteger(Number(r.blockNumber)) ||
    Number(r.blockNumber) < 1
  )
    throw Error("Transaction mismatch");
  const tx = await request("eth_getTransactionByHash", [t.hash]);
  if(t.token&&!demo){
    const parsed=tokenTransfer(t.token,tx,r)
    if(parsed.to!==t.to||parsed.n!==rawAmount(t.amount,t.token)||!tx.blockHash||tx.blockHash!==r.blockHash||tx.blockNumber!==r.blockNumber)throw Error("Transaction mismatch")
  }
  if (
    (tx.blockNumber != null &&
      BigInt(tx.blockNumber) !== BigInt(r.blockNumber)) ||
    (r.from && getAddress(r.from) !== t.from) ||
    (!t.token && r.to && getAddress(r.to) !== t.to) ||
    tx.hash !== t.hash ||
    r.transactionHash !== t.hash ||
    getAddress(tx.from) !== t.from ||
    (!t.token&&(getAddress(tx.to) !== t.to || BigInt(tx.value) !== units(t.amount)))
  )
    throw Error("Transaction mismatch");
  const b = await request("eth_getBlockByNumber", [r.blockNumber, false]);
  if (
    !Number.isFinite(Number(b.timestamp)) ||
    Number(b.timestamp) <= 0 ||
    (r.blockHash && b.hash !== r.blockHash) ||
    (tx.blockHash && tx.blockHash !== b.hash) ||
    (b.number != null && BigInt(b.number) !== BigInt(r.blockNumber))
  )
    throw Error("Transaction mismatch");
  return {
    ...t,
    time: Number(b.timestamp) * 1000,
    block: Number(r.blockNumber),
    status: Number(r.status) === 1 ? "Confirmed" : "Failed",
    fee: formatEther(
      BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice ?? tx.gasPrice),
    ),
  };
}
export function download(file: string, text: string, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
export function receipt(t: Tx, tr: (s: string) => string, lang = "en") {
  if (t.market || tr("From") !== "From")
    return [
      t.market
        ? (demo ? tr("Simulated receipt") + " / " : "QMS Testnet / ") +
          tr(t.market.kind)
        : tr(demo ? "Simulated receipt" : "Testnet transfer receipt"),
      tr(
        demo
          ? "SIMULATION ONLY / No funds moved"
          : "Testnet only / No monetary value",
      ),
      "QMS Testnet · 19480",
      tr(t.status),
      new Date(t.time).toISOString(),
      t.market
        ? tr(t.market.actual ? "Settled amounts" : "Quoted amounts") +
          " · " +
          recordAmount(t.amount,lang) +
          " " +
          t.market.first +
          (t.market.kind === "Swap" ? " → " : " + ") +
          recordAmount(t.market.quote,lang) +
          " " +
          t.market.second
        : tr("Amount") + ": " + recordAmount(t.amount,lang) + " "+(t.token??"tQMS"),
      tr("From") + ": " + t.from,
      tr("To") + ": " + t.to,
      tr("Network fee") + ": " + ((t.fee && recordAmount(t.fee,lang)) || tr("Unknown")) + " tQMS",
      tr(demo ? "Simulation ID" : "Transaction hash") + ": " + t.hash,
      demo
        ? tr("This record is not proof of payment.")
        : explorer + "/tx/" + t.hash,
    ].join("\n");

  return [
    demo
      ? "QSENDRA DEMO / SIMULATED RECEIPT / NO PAYMENT"
      : "QSENDRA    /    TRANSFER RECEIPT",
    "QMS Testnet · Chain 19480 · No monetary value",
    t.status,
    new Date(t.time).toISOString(),
    "Amount: " + recordAmount(t.amount,lang) + " "+(t.token??"tQMS"),
    "From: " + t.from,
    "To: " + t.to,
    "Network fee: " + ((t.fee && recordAmount(t.fee,lang)) || "Unknown") + " tQMS",
    (demo ? "Simulation ID: " : "Transaction hash: ") + t.hash,
    demo
      ? "This record exists only in the simulation."
      : explorer + "/tx/" + t.hash,
  ].join("\n");
}

export const demo = process.env.QSENDRA_DEMO === "1";

// Read-only secondary lookup when the wallet cannot supply a receipt.
export async function lookupMarket(hash: string, owner: string) {
  if (demo || !/^0x[0-9a-f]{64}$/i.test(hash)) throw Error();
  async function query(method: string, params: string[], id: number) {
    const response = await fetch(rpc, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
      signal: AbortSignal.timeout(8000),
    });
    const data = await response.json();
    if (!response.ok || data.id !== id || data.error || !("result" in data))
      throw Error();
    return data.result;
  }
  const [network, receipt] = await Promise.all([
    query("eth_chainId", [], 1),
    query("eth_getTransactionReceipt", [hash], 2),
  ]);
  if (network !== chain) throw Error();
  if (receipt === null) {
    const tx = await query("eth_getTransactionByHash", [hash], 3);
    return { receipt: null, missing: tx === null };
  }
  if (
    receipt.transactionHash?.toLowerCase() !== hash.toLowerCase() ||
    address(receipt.from) !== address(owner) ||
    !receipt.blockHash ||
    !["0x0", "0x1"].includes(receipt.status)
  )
    throw Error();
  return { receipt, missing: false };
}
