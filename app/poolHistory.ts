import { rpcRead } from "./network";
import { chain, explorer } from "./payments";
import { pools } from "./qwap";
type Snapshot = [bigint, bigint, bigint];
// Equal-weight constant product pool. Compare one LP unit with its
// original token quantities, both valued at the ending reserve ratio.
export function benchmark(before: Snapshot, after: Snapshot) {
  if ([...before, ...after].some((n) => n <= BigInt(0))) throw Error();
  const [a, b, s] = before.map(Number),
    [x, y, t] = after.map(Number);
  const ratio = x / y / (a / b);
  const il = -((Math.sqrt(ratio) - 1) ** 2) / (1 + ratio);
  const vsHold = (2 * s) / t / (a / x + b / y) - 1;
  if (!Number.isFinite(il) || !Number.isFinite(vsHold)) throw Error();
  return { il, vsHold };
}
async function snapshot(to: string, block: string): Promise<Snapshot> {
  const [reserve, supply] = await Promise.all(
    ["0x0902f1ac", "0x18160ddd"].map((data) =>
      rpcRead("eth_call", [{ to, data }, block]),
    ),
  );
  if (!/^0x[0-9a-f]{192}$/i.test(reserve) || !/^0x[0-9a-f]{64}$/i.test(supply))
    throw Error();
  return [
    BigInt(reserve.slice(0, 66)),
    BigInt("0x" + reserve.slice(66, 130)),
    BigInt(supply),
  ];
}
export async function comparePool(to: string, days: number) {
  if (!Object.values(pools).includes(to) || ![7, 30].includes(days))
    throw Error();
  const [network, head] = await Promise.all([
    rpcRead("eth_chainId"),
    rpcRead("eth_getBlockByNumber", ["latest", false]),
  ]);
  const end = Number(head?.timestamp),
    start = end - days * 86400;
  if (
    network !== chain ||
    !Number.isSafeInteger(end) ||
    Math.abs(Date.now() / 1000 - end) > 120 ||
    !/^0x[0-9a-f]+$/i.test(head.number)
  )
    throw Error();
  const r = await fetch(
    explorer +
      "/api?module=block&action=getblocknobytime&timestamp=" +
      start +
      "&closest=before",
    {
      signal: AbortSignal.timeout(8000),
      credentials: "omit",
      redirect: "error",
    },
  );
  if (!r.ok) throw Error();
  const h = Number((await r.json()).result?.blockNumber);
  if (!Number.isSafeInteger(h) || h <= 0 || h >= Number(head.number))
    throw Error();
  const block = "0x" + h.toString(16);
  const old = await rpcRead("eth_getBlockByNumber", [block, false]);
  if (
    Number(old?.number) !== h ||
    !Number.isSafeInteger(Number(old.timestamp)) ||
    Number(old.timestamp) > start ||
    start - Number(old.timestamp) > 300
  )
    throw Error();
  const [before, after] = await Promise.all([
    snapshot(to, block),
    snapshot(to, head.number),
  ]);
  return { ...benchmark(before, after), start: h, end: Number(head.number) };
}
