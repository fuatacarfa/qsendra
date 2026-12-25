import { Interface, formatUnits } from "ethers";
import { tokens, pools, router, decimals } from "../../qwap";
import { rpc, chain } from "../../payments";
import type { aggregate } from "../../metrics";
type Rows = ReturnType<typeof aggregate>["recent"];
const cache = new Map<string, string>();
const events = new Interface([
  "event Swap(address indexed sender,uint256 a,uint256 b,uint256 c,uint256 d,address indexed to)",
  "event Mint(address indexed sender,uint256 a,uint256 b)",
  "event Burn(address indexed sender,uint256 a,uint256 b,address indexed to)",
  "event Approval(address indexed owner,address indexed spender,uint256 amount)",
  "event Deposit(address indexed dst,uint256 amount)",
  "event Withdrawal(address indexed src,uint256 amount)",
]);
const fmt = (n: bigint, s: string) => formatUnits(n, decimals(s)) + " " + s;
export function amounts(kind: number, logs: any[]) {
  const swaps: string[][] = [];
  const native = logs.some(
    (l) =>
      !l.removed &&
      l.address.toLowerCase() === tokens.WQMS.toLowerCase() &&
      ["Deposit", "Withdrawal"].includes(events.parseLog(l)?.name || ""),
  );
  const asset = (s: string) => (s === "tQMS" && !native ? "WQMS" : s);
  for (const l of logs) {
    if (l.removed) continue;
    const addr = l.address.toLowerCase();
    const pool = Object.keys(pools).find(
      (k) => pools[k].toLowerCase() === addr,
    );
    const token = Object.keys(tokens).find(
      (k) => k !== "tQMS" && tokens[k].toLowerCase() === addr,
    );
    if (!pool && !token) continue;
    const e = events.parseLog(l);
    if (!e) continue;
    const a = e.args;
    if (kind === 3 && e.name === "Approval" && a[1] === router)
      return fmt(a[2], pool ? pool + " LP" : token!);
    if (kind === 5 && token === "WQMS") {
      if (e.name === "Deposit") return fmt(a[1], "tQMS") + " → WQMS";
      if (e.name === "Withdrawal") return fmt(a[1], "WQMS") + " → tQMS";
    }
    if (!pool || a[0] !== router) continue;
    const [x, y] = pool
      .split("-")
      .map(asset)
      .sort((u, v) => (BigInt(tokens[u]) < BigInt(tokens[v]) ? -1 : 1));
    if ((kind === 2 && e.name === "Mint") || (kind === 4 && e.name === "Burn"))
      return fmt(a[1], x) + " + " + fmt(a[2], y);
    if (kind === 1 && e.name === "Swap")
      swaps.push([
        a[1] ? fmt(a[1], x) : fmt(a[2], y),
        a[3] ? fmt(a[3], x) : fmt(a[4], y),
      ]);
  }
  if (swaps.length) return swaps[0][0] + " → " + swaps[swaps.length - 1][1];
}
export async function enrich(rows: Rows) {
  const missing = rows.filter((r) => r.kind && !cache.has(r.hash));
  if (missing.length)
    try {
      const response = await fetch(rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(3500),
        body: JSON.stringify([
          { id: 0, jsonrpc: "2.0", method: "eth_chainId", params: [] },
          ...missing.map((r, i) => ({
            id: i + 1,
            jsonrpc: "2.0",
            method: "eth_getTransactionReceipt",
            params: [r.hash],
          })),
        ]),
      });
      if (response.ok) {
        const batch = await response.json();
        if (
          Array.isArray(batch) &&
          batch.find((x) => x.id === 0)?.result === chain
        )
          for (const { id, result: r } of batch) {
            const row = missing[id - 1];
            if (
              !row ||
              r?.status !== "0x1" ||
              r.transactionHash?.toLowerCase() !== row.hash.toLowerCase()
            )
              continue;
            try {
              const value = amounts(row.kind, r.logs);
              if (value) {
                if (cache.size >= 512) cache.delete(cache.keys().next().value!);
                cache.set(row.hash, value);
              }
            } catch {}
          }
      }
    } catch {}
  return rows.map((r) => ({ ...r, amounts: cache.get(r.hash) }));
}
