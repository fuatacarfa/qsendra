import { formatUnits } from "ethers";
import { assets, decimals, type Position } from "./qwap";

// Indicative spot value only. No extra quote calls, no effect on execution.
export function estimateUSD(balances: bigint[], positions: Position[]) {
  const units = (n: bigint, s: string) => Number(formatUnits(n, decimals(s)));
  const amounts: Record<string, number> = {};
  assets.forEach((s, i) => (amounts[s] = units(balances[i], s)));
  const prices = spotPrices(positions);
  for (const { pair, balance, total, ratio } of positions) {
    if (balance && total <= BigInt(0)) return null;
    if (balance)
      pair.forEach(
        (s, i) => (amounts[s] += units((ratio[i] * balance) / total, s)),
      );
  }
  let sum = 0;
  for (const s of assets) {
    if (!amounts[s]) continue;
    if (!prices[s]) return null;
    sum += amounts[s] * prices[s];
  }
  return Number.isFinite(sum) ? sum : null;
}

export function spotPrices(positions: Pick<Position, "pair" | "ratio">[]) {
  const units = (n: bigint, s: string) => Number(formatUnits(n, decimals(s)));
  let dollars = 0,
    native = 0;
  const prices: Record<string, number> = { USDC: 1, USDT: 1 };
  const ratios: Record<string, number> = {};
  for (const { pair, ratio } of positions) {
    if (pair[1] !== "tQMS") continue;
    const token = pair[0],
      x = units(ratio[0], token),
      y = units(ratio[1], "tQMS");
    if (!x || !y) continue;
    if (token === "USDC" || token === "USDT") {
      dollars += x;
      native += y;
    } else ratios[token] = y / x;
  }
  if (native) {
    prices.tQMS = prices.WQMS = dollars / native;
    for (const [s, r] of Object.entries(ratios)) prices[s] = prices.tQMS * r;
  }
  return prices;
}
export function dollars(value: number | null, lang: string) {
  if (value === null || !Number.isFinite(value)) return "—";
  const tiny = value > 0 && value < 0.01;
  return (
    (tiny ? "< " : "") +
    (tiny ? 0.01 : value).toLocaleString(lang, {
      style: "currency",
      currency: "USD",
      currencyDisplay: "narrowSymbol",
    })
  );
}
