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

function csvCell(text: string) {
  // Spreadsheet applications can interpret even a quoted cell as a formula.
  const value = /^[\s\u200b\ufeff]*[=+@\-＝＋＠－]/u.test(text)
    ? "'" + text
    : text;
  return '"' + value.replaceAll('"', '""') + '"';
}
export function exportInvoices(
  rows: Bill[],
  account: string,
  simulated: boolean,
  today: string,
  tr: (key: string) => string,
  format: "csv" | "json",
) {
  const items = rows.map(
    ({
      id,
      date,
      createdAt,
      note,
      due,
      amount,
      paid,
      linkedHash,
      simulated: mock,
    }) => ({
      id,
      date,
      createdAt,
      note,
      due,
      amount,
      token: "tQMS",
      status: paid
        ? mock
          ? "Paid (demo)"
          : linkedHash
            ? "Confirmed"
            : "Paid (manual)"
        : due && due < today
          ? "Overdue"
          : "Pending",
      linkedHash: simulated ? undefined : linkedHash,
    }),
  );
  const network = simulated ? tr("Simulation") : "QMS Testnet";
  if (format === "json")
    return JSON.stringify(
      {
        schema: "qsendra-invoices/1",
        chainId: 19480,
        simulated,
        account,
        items,
      },
      null,
      2,
    );
  return (
    "\uFEFF" +
    [
      [
        tr("Invoice"),
        tr("Date"),
        tr("Due date"),
        tr("Amount"),
        tr("Token"),
        tr("Description"),
        tr("Status"),
        tr("To"),
        tr("Transaction hash"),
        tr("Network"),
      ],
      ...items.map((v) => [
        v.id,
        v.date,
        v.due,
        v.amount,
        v.token,
        v.note,
        tr(v.status),
        account,
        v.linkedHash ?? "",
        network,
      ]),
    ]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n")
  );
}
