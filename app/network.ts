import { chain, rpc, demo } from "./payments";

export async function rpcRead(method: string, params: unknown[] = []) {
  const r = await fetch(rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 191, method, params }),
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  const body = await r.json();
  if (!r.ok || body.id !== 191 || body.error || !("result" in body))
    throw Error("RPC unavailable");
  return body.result;
}
export async function head() {
  const [network, b] = await Promise.all([
    rpcRead("eth_chainId"),
    rpcRead("eth_getBlockByNumber", ["latest", false]),
  ]);
  if (
    network !== chain ||
    !b?.number ||
    !b.timestamp ||
    !Number.isSafeInteger(Number(b.number)) ||
    !Number.isSafeInteger(Number(b.timestamp)) ||
    Number(b.timestamp) > Date.now() / 1000 + 60
  )
    throw Error();
  return { height: Number(b.number), time: Number(b.timestamp) * 1000 };
}
export const health = (time: number, now = Date.now()) =>
  !time
    ? "Unknown"
    : now - time >= 120000
      ? "Stalled"
      : now - time >= 45000
        ? "Slow"
        : "Active";
export const pause = "Network unavailable or stale. Try again later.";
export async function guard() {
  if (demo) return;
  const b = await head().catch(() => null);
  if (!b || health(b.time) === "Stalled") throw Error(pause);
}
