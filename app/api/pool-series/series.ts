import { formatUnits } from "ethers";
import { pools, tokens, decimals } from "../../qwap";
import { chain, explorer, rpc } from "../../payments";
import { spotPrices } from "../../valuation";
const day = 86400000;
export type Point = { time: number; volume: number; tvl: number | null };
type Series = { start: number; end: number; points: Point[]; total: number };
function amount(s: unknown) {
  if (
    typeof s !== "string" ||
    !/^\d+(\.\d+)?$/.test(s) ||
    !Number.isFinite(Number(s))
  )
    throw Error();
  return Number(s);
}
export function aggregate(d: any, days: number, now = Date.now()): Series {
  const start = Date.parse(d.start),
    end = Date.parse(d.end),
    step = d.interval_seconds * 1000;
  if (
    !Number.isFinite(start + end) ||
    end <= start ||
    end - start > days * day + 1000 ||
    end > now + 60000 ||
    now - end > 3600000 ||
    Date.parse(d.as_of_block.time) !== end ||
    ![3600000, 14400000].includes(step) ||
    !Array.isArray(d.points) ||
    d.points.length !== Math.ceil((end - start) / step)
  )
    throw Error();
  const points: Point[] = [];
  let total = 0;
  d.points.forEach((p: any, i: number) => {
    const time = Date.parse(p.timestamp);
    if (time !== Math.min(end, start + (i + 1) * step)) throw Error();
    const volume = amount(p.volume_usd);
    if ((i * step) % day === 0) points.push({ time, volume: 0, tvl: null });
    const last = points[points.length - 1];
    last.time = time;
    last.volume += volume;
    total += volume;
  });
  if (
    !Number.isFinite(total) ||
    Math.abs(total - amount(d.total_volume_usd)) >
      Math.max(0.000001, total * 1e-7)
  )
    throw Error();
  return { start, end, total, points };
}
async function json(url: string, budget: AbortSignal, body?: unknown) {
  const res = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([budget, AbortSignal.timeout(10000)]),
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!res.ok) throw Error();
  return res.json();
}
async function snapshot(pair: string, time: number, budget: AbortSignal) {
  const seconds = Math.floor(time / 1000);
  const n = Number(
    (
      await json(
        explorer +
          "/api?module=block&action=getblocknobytime&timestamp=" +
          seconds +
          "&closest=before",
        budget,
      )
    ).result?.blockNumber,
  );
  if (!Number.isSafeInteger(n) || n <= 0) throw Error();
  const tag = "0x" + n.toString(16);
  const names = [
    ...new Set([
      pair,
      "USDT-tQMS",
      "USDC-tQMS",
      ...pair
        .split("-")
        .filter((t) => t === "WETH" || t === "WBTC")
        .map((t) => t + "-tQMS"),
    ]),
  ];
  const calls = [
    ["eth_chainId", []],
    ["eth_getBlockByNumber", [tag, false]],
    ...names.map((k) => [
      "eth_call",
      [{ to: pools[k], data: "0x0902f1ac" }, tag],
    ]),
  ];
  const replies = await json(
    rpc,
    budget,
    calls.map(([method, params], id) => ({
      method,
      params,
      id,
      jsonrpc: "2.0",
    })),
  );
  const read = (id: number) => replies.find((x: any) => x.id === id)?.result;
  const block = read(1),
    lag = seconds - Number(block?.timestamp);
  if (
    read(0) !== chain ||
    Number(block?.number) !== n ||
    !Number.isSafeInteger(lag) ||
    lag < 0 ||
    lag > 300
  )
    throw Error();
  const reserves = names.map((name, i) => {
    const raw = read(i + 2),
      pair = name.split("-");
    if (!/^0x[0-9a-f]{192}$/i.test(raw)) throw Error();
    const ratio = [BigInt(raw.slice(0, 66)), BigInt("0x" + raw.slice(66, 130))];
    if (ratio.some((v) => !v)) throw Error();
    if (BigInt(tokens[pair[0]]) > BigInt(tokens[pair[1]])) ratio.reverse();
    return { pair, ratio };
  });
  const prices = spotPrices(reserves);
  const value = reserves[0].pair.reduce(
    (sum, s, i) =>
      sum + Number(formatUnits(reserves[0].ratio[i], decimals(s))) * prices[s],
    0,
  );
  if (!(value > 0 && Number.isFinite(value))) throw Error();
  return value;
}
export async function build(pair: string, days: number, tvl: boolean) {
  if (!Object.hasOwn(pools, pair) || ![7, 30].includes(days)) throw Error();
  const url =
    "https://testnet.qwap.xyz/v1/pools/" +
    pools[pair].toLowerCase() +
    "/volume-history?range=" +
    (days === 7 ? "1w" : "1m");
  const budget = AbortSignal.timeout(40000);
  const result = aggregate(await json(url, budget), days);
  if (tvl) {
    let next = 0;
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (!budget.aborted && next < result.points.length) {
          const p = result.points[result.points.length - 1 - next++];
          p.tvl = await snapshot(pair, p.time, budget).catch(() => null);
        }
      }),
    );
  }
  return result;
}
