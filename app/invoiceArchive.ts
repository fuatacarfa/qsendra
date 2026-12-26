import { asset, rawAmount, type Asset } from "./requestAssets";
export type Bill = {
  createdAt?: number;
  paid?: boolean;
  linkedHash?: string;
  simulated?: boolean;
  id: string;
  date: string;
  token?: Asset;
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
    rawAmount(row.amount, asset(row.token === undefined ? "tQMS" : row.token));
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
      token,
    }) => ({
      id,
      date,
      createdAt,
      note,
      due,
      amount,
      token: token ?? "tQMS",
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

// Only accept the invoice export schema. A linked receipt must be checked
// independently before the caller commits any new records.
export function restorePlan(
  raw: string,
  account: string,
  demo: boolean,
  saved: Bill[],
) {
  const v = JSON.parse(raw);
  if (
    v.schema !== "qsendra-invoices/1" ||
    v.chainId !== 19480 ||
    v.simulated !== demo ||
    typeof v.account !== "string" ||
    v.account.toLowerCase() !== account.toLowerCase() ||
    !Array.isArray(v.items) ||
    !v.items.length ||
    v.items.length > 50
  )
    throw Error();
  function date(s: string) {
    return (
      typeof s === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(s) &&
      new Date(s).toISOString().slice(0, 10) === s
    );
  }
  const rows = v.items.map((r: any) => {
    const {
      id,
      amount,
      date: issued,
      createdAt,
      due,
      note,
      linkedHash,
      status,
    } = r;
    if (
      !date(issued) ||
      (due !== "" && !date(due)) ||
      typeof note !== "string" ||
      note.length > 96 ||
      /[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(note) ||
      ![
        "Pending",
        "Overdue",
        "Paid (manual)",
        "Paid (demo)",
        "Confirmed",
      ].includes(status) ||
      (status === "Confirmed") !== (linkedHash !== undefined) ||
      (status === "Paid (demo)" && !demo) ||
      (demo && linkedHash) ||
      (linkedHash && !createdAt)
    )
      throw Error();
    return {
      id,
      amount,
      date: issued,
      createdAt,
      due,
      note,
      linkedHash,
      token: asset(r.token),
      paid: status.startsWith("Paid") || status === "Confirmed",
      simulated: status === "Paid (demo)",
    };
  });
  const clean = parseArchive(JSON.stringify(rows)).rows;
  const added = clean.filter((row) => !saved.some((x) => x.id === row.id));
  parseArchive(JSON.stringify([...saved, ...added]));
  return { added, skipped: clean.length - added.length };
}
