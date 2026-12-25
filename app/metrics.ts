import { solidityPackedKeccak256, keccak256 } from "ethers";
export type Intent = { from: string; to: string; value: string; data?: string };
export function commitment(tx: Intent) {
  return solidityPackedKeccak256(
    ["address", "address", "uint256", "bytes32"],
    [
      tx.from.toLowerCase(),
      tx.to.toLowerCase(),
      tx.value,
      keccak256(tx.data || "0x"),
    ],
  );
}
export const day = 86400000;
export type Entry = {
  hash: string;
  time: number;
  kind: number;
  sender: string;
  historical?: boolean;
  wei: string;
};
export function aggregate(entries: Entry[], days: number, now: number) {
  const start = Math.floor(now / day) * day - (days - 1) * day;
  const unique = new Map(
    entries
      .filter((e) => e.time >= start && e.time <= now)
      .map((e) => [e.hash, e]),
  );
  const rows = Array.from(unique.values()).sort((a, b) => b.time - a.time);
  const daily: number[] = Array(days).fill(0),
    counts = [0, 0, 0, 0, 0, 0];
  let volume = BigInt(0);
  for (const r of rows) {
    daily[Math.floor((r.time - start) / day)]++;
    counts[r.kind]++;
    if (!r.kind) volume += BigInt(r.wei);
  }
  return {
    start,
    now,
    daily,
    counts,
    total: rows.length,
    historical: rows.filter((r) => r.historical).length,
    wallets: new Set(rows.map((r) => r.sender)).size,
    volume: String(volume),
    recent: rows.map(({ hash, time, kind, wei, historical }) => ({
      hash,
      time,
      kind,
      wei,
      historical,
      amounts: undefined as string | undefined,
    })),
  };
}
