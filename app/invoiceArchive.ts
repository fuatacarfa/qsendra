import { formatUnits } from "ethers";
export type Part = { amount: string; hash?: string };
type RecordAmounts = {
  amount: string;
  token?: Asset;
  linkedHash?: string;
  parts?: Part[];
};
export function parts(b: RecordAmounts): Part[] {
  return (
    b.parts ?? (b.linkedHash ? [{ hash: b.linkedHash, amount: b.amount }] : [])
  );
}
export function balance(b: RecordAmounts) {
  const token = b.token ?? "tQMS",
    total = rawAmount(b.amount, token);
  const received = parts(b).reduce(
    (sum, p) => sum + rawAmount(p.amount, token),
    BigInt(0),
  );
  const fmt = (n: bigint) =>
    formatUnits(n, token === "tQMS" ? 18 : 6).replace(/\.0$/, "");
  return {
    received: fmt(received),
    remaining: fmt(total > received ? total - received : BigInt(0)),
    excess: fmt(received > total ? received - total : BigInt(0)),
    paid: received >= total,
    percent: Number((received * BigInt(10000)) / total) / 100,
  };
}
export function reconcile(b: Bill, list: Part[], demo: boolean): Bill {
  const row = {
    ...b,
    linkedHash: undefined,
    parts: list.length ? list : undefined,
    simulated: demo && !!list.length,
  };
  return { ...row, paid: balance(row).paid };
}
import { asset, rawAmount, type Asset } from "./requestAssets";
export type Bill = {
  parts?: Part[];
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
    if (row.parts !== undefined) {
      if (
        !Array.isArray(row.parts) ||
        !row.parts.length ||
        row.parts.length > 16 ||
        row.linkedHash !== undefined ||
        !row.createdAt ||
        balance(row).paid !== row.paid
      )
        throw Error();
      for (const p of row.parts) {
        if (typeof p.amount !== "string") throw Error();
        if (row.simulated) {
          if (p.hash !== undefined) throw Error();
          continue;
        }
        if (
          typeof p.hash !== "string" ||
          !/^0x[a-f0-9]{64}$/i.test(p.hash) ||
          hashes.has(p.hash.toLowerCase())
        )
          throw Error();
        p.hash = p.hash.toLowerCase();
        hashes.add(p.hash);
      }
    }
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
      parts: entries,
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
      parts: entries,
      status: paid
        ? mock
          ? "Paid (demo)"
          : linkedHash || entries
            ? "Confirmed"
            : "Paid (manual)"
        : entries
          ? "Partial payment"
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
        tr("Received"),
        tr("Remaining"),
        tr("Overpayment"),
        tr("Payments"),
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
        parts(v)
          .map((p) => p.hash)
          .join(" | "),
        network,
        ...(parts(v).length
          ? [
              balance(v).received,
              balance(v).remaining,
              balance(v).excess,
              parts(v)
                .map((p) => p.amount)
                .join(" | "),
            ]
          : ["", "", "", ""]),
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
        "Partial payment",
        "Pending",
        "Overdue",
        "Paid (manual)",
        "Paid (demo)",
        "Confirmed",
      ].includes(status) ||
      (r.parts !== undefined
        ? !Array.isArray(r.parts) ||
          !["Partial payment", demo ? "Paid (demo)" : "Confirmed"].includes(
            status,
          )
        : status === "Partial payment" ||
          (status === "Confirmed") !== (linkedHash !== undefined)) ||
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
      parts: r.parts?.map(({ amount, hash }: Part) => ({ amount, hash })),
      token: asset(r.token),
      paid: status.startsWith("Paid") || status === "Confirmed",
      simulated: demo && (status === "Paid (demo)" || !!r.parts),
    };
  });
  const clean = parseArchive(JSON.stringify(rows)).rows;
  const added = clean.filter((row) => !saved.some((x) => x.id === row.id));
  parseArchive(JSON.stringify([...saved, ...added]));
  return { added, skipped: clean.length - added.length };
}
