import { units } from "./payments";
export type Bill = {
  createdAt?: number;
  paid?: boolean;
  linkedHash?: string;
  simulated?: boolean;
  id: string;
  date: string;
  amount: string;
  note: string;
  due: string;
};

export function parseArchive(raw: string | null) {
  const rows: Bill[] = raw === null ? [] : JSON.parse(raw);
  if (!Array.isArray(rows) || rows.length > 50) throw Error();
  const ids = new Set<string>(),
    hashes = new Set<string>();
  for (const row of rows) {
    if (
      !row ||
      typeof row.id !== "string" ||
      !/^QS-[A-F0-9]{8}$/.test(row.id) ||
      ids.has(row.id) ||
      typeof row.amount !== "string" ||
      typeof row.note !== "string" ||
      typeof row.date !== "string" ||
      typeof row.due !== "string" ||
      (row.createdAt !== undefined &&
        (!Number.isSafeInteger(row.createdAt) || row.createdAt <= 0)) ||
      (row.paid !== undefined && typeof row.paid !== "boolean") ||
      (row.simulated !== undefined && typeof row.simulated !== "boolean")
    )
      throw Error();
    units(row.amount);
    ids.add(row.id);
    if (row.linkedHash !== undefined) {
      if (
        typeof row.linkedHash !== "string" ||
        !/^0x[a-f0-9]{64}$/i.test(row.linkedHash) ||
        !row.paid ||
        row.simulated
      )
        throw Error();
      row.linkedHash = row.linkedHash.toLowerCase();
      if (hashes.has(row.linkedHash)) throw Error();
      hashes.add(row.linkedHash);
    }
  }
  return { rows, raw };
}
