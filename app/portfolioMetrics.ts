import { formatEther, parseEther, parseUnits, formatUnits } from "ethers";
import { decimals, assets } from "./qwap";
import type { Tx } from "./payments";

export const day = 86400000;
export function history(raw: unknown, today: number) {
  const map = new Map<number, number>();
  if (Array.isArray(raw))
    for (const row of raw.slice(-30)) {
      if (!Array.isArray(row)) continue;
      const [date, value] = row;
      if (
        Number.isInteger(date) &&
        date <= today &&
        date > today - 30 &&
        Number.isFinite(value) &&
        value >= 0
      )
        map.set(date, value);
    }
  return [...map].sort((a, b) => a[0] - b[0]);
}
export function summarize(
  rows: Tx[],
  account: string,
  start: number,
  now: number,
  simulation = false,
) {
  const seen = new Set<string>(),
    fees = new Map<string, bigint>(),
    flows = new Map<string, Map<string, bigint>>();
  let gas = BigInt(0),
    count = 0,
    missing = 0;
  const swaps: Tx[] = [];
  for (const t of rows) {
    const hash = t.hash?.toLowerCase();
    if (
      !hash ||
      seen.has(hash) ||
      t.from?.toLowerCase() !== account.toLowerCase() ||
      !Number.isFinite(t.time) ||
      t.time < start ||
      t.time > now ||
      !["Confirmed", "Failed"].includes(t.status) ||
      (!simulation &&
        (!Number.isSafeInteger(t.block) ||
          !t.block ||
          t.block < 1 ||
          !/^0x[0-9a-f]{64}$/.test(hash)))
    )
      continue;
    seen.add(hash);
    const m = t.market;
    const kind = t.approval
      ? "Token approval"
      : t.cancelled
        ? "Cancelled"
        : m?.kind || "Send";
    if (/^\d{1,59}(\.\d{1,18})?$/.test(t.fee)) {
      const f = parseEther(t.fee);
      gas += f;
      count++;
      fees.set(kind, (fees.get(kind) || BigInt(0)) + f);
    } else missing++;
    if (
      t.status !== "Confirmed" ||
      t.approval ||
      t.cancelled ||
      t.cancelling ||
      !m ||
      (!m.actual && !simulation) ||
      !assets.includes(m.first) ||
      !assets.includes(m.second)
    )
      continue;
    try {
      const a = parseUnits(t.amount, decimals(m.first)),
        b = parseUnits(m.quote, decimals(m.second));
      if (a <= BigInt(0) || b <= BigInt(0)) continue;
      if (m.kind === "Swap") {
        swaps.push(t);
        continue;
      }
      if (!m.actual) continue;
      const pair = [m.first, m.second].sort(),
        key = pair.join(" / ");
      const amounts = flows.get(key) || new Map<string, bigint>();
      for (const [s, n] of [
        [m.first, a],
        [m.second, b],
      ] as const) {
        const k = m.kind + "|" + s;
        amounts.set(k, (amounts.get(k) || BigInt(0)) + n);
      }
      flows.set(key, amounts);
    } catch {
      continue;
    }
  }
  return {
    gas: formatEther(gas),
    missing,
    average: formatEther(count ? gas / BigInt(count) : BigInt(0)),
    count,
    fees: [...fees].map(([k, v]) => [k, formatEther(v)]),
    swaps: swaps.sort((a, b) => b.time - a.time),
    flows: [...flows].map(([pair, values]) => ({
      pair,
      lines: [...values].map(([key, n]) => {
        const [kind, s] = key.split("|");
        return { kind, s, value: formatUnits(n, decimals(s)) };
      }),
    })),
  };
}
