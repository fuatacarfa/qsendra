import {localNumbers,recordAmount} from "./locales";
import { useEffect } from "react";
import { parts, balance, reconcile } from "./invoiceArchive";
import { incoming, inspectPayment } from "./matches";
import { stables, type Stable } from "./requestAssets";
import { decide } from "./decision";
import { useState, useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { verifyPayment, paymentCandidates } from "./matches";
import {
  chain,
  explorer,
  type Tx,
  demo,
  save,
  download,
  short,
} from "./payments";
import { useLanguage } from "./Language";

import { type Asset, rawAmount } from "./requestAssets";
import {
  restorePlan,
  exportInvoices,
  parseArchive,
  type Bill,
} from "./invoiceArchive";
function reference() {
  return (
    "QS-" +
    crypto
      .getRandomValues(new Uint32Array(1))[0]
      .toString(16)
      .padStart(8, "0")
      .toUpperCase()
  );
}
export default function Requests({
  account,
  hidden = false,
  transfers,
  link,
  amount,
  choose,
  token,
}: {
  account: string;
  hidden?: boolean;
  transfers: Tx[];
  link: string;
  amount: string;
  token: Asset;
  choose: (amount: string, token?: Asset) => void;
}) {
  const { tr,lang } = useLanguage();
  const key = "qs-requests-" + account;
  const [archive] = useState(() => {
    try {
      return parseArchive(localStorage.getItem(key) ?? null);
    } catch {
      return null;
    }
  });
  const [saved, update] = useState<Bill[]>(archive?.rows ?? []);
  const snapshot = useRef(archive?.raw);
  const [expanded, expand] = useState(false);
  const [recent, setRecent] = useState<Tx[]>([]);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    setRecent([]);
    setOffline(false);
    if (!expanded || demo || hidden) return;
    const tokens = (Object.keys(stables) as Stable[]).filter((t) =>
      saved.some((b) => b.token === t && !b.paid),
    );
    if (!tokens.length) return;
    const controller = new AbortController();
    let active = false;
    async function refresh() {
      if (document.hidden || active) return;
      active = true;
      const results = await Promise.allSettled(
        tokens.map(async (t) => {
          const res = await fetch(
            explorer +
              "/api/v2/addresses/" +
              account +
              "/token-transfers?token=" +
              stables[t],
            {
              signal: AbortSignal.any([
                controller.signal,
                AbortSignal.timeout(12000),
              ]),
            },
          );
          if (!res.ok) throw Error();
          return incoming((await res.json()).items, t);
        }),
      );
      active = false;
      if (controller.signal.aborted) return;
      setOffline(results.some((r) => r.status === "rejected"));
      setRecent(
        results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
      );
    }
    refresh();
    const timer = setInterval(refresh, 45000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [expanded, account, hidden, saved]);
  function simulate(v: Bill, amount: string) {
    try {
      rawAmount(amount, v.token ?? "tQMS");
      persist(
        saved.map((r) =>
          r.id === v.id ? reconcile(v, [...parts(v), { amount }], true) : r,
        ),
      );
    } catch {
      say("Invalid amount.");
    }
  }
  const candidates = paymentCandidates(
    chain,
    saved.map((v) => ({ ...v, account, createdAt: v.createdAt ?? 0 })),
    hidden ? [] : [...transfers, ...recent],
    Date.now(),
  );
  const [id, identify] = useState(reference);
  const [due, setDue] = useState("");
  const [note, describe] = useState("");
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const qr = useRef<HTMLDivElement>(null);
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  const date = saved.find((v) => v.id === id)?.date || today;
  const [query, search] = useState(""),
    [filter, setFilter] = useState("All");
  const visible = saved.filter(
    (v) =>
      (filter === "All" ||
        (filter === "Paid"
          ? v.paid
          : !v.paid && (filter === "Pending" || (v.due && v.due < today)))) &&
      [
        v.id,
        v.token ?? "tQMS",
        v.amount,
        v.note,
        v.due,
        ...parts(v).map((p) => p.hash),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  async function linkTx(v: Bill, raw: string) {
    if (busy || demo || v.paid) return;
    wait(true);
    say("");
    try {
      const hash = raw.trim().toLowerCase();
      if (saved.some((r) => parts(r).some((p) => p.hash === hash)))
        throw Error();
      const tx = await inspectPayment(
        { ...v, account, createdAt: v.createdAt ?? 0 },
        hash,
      );
      const next = reconcile(
          v,
          [...parts(v), { hash, amount: tx.amount }],
          false,
        ),
        sum = balance(next);
      if (
        await decide(tr("Link payment") + " · " + v.id + "?", tr, [
          [tr("From"), tx.from],
          [tr("Amount"), recordAmount(tx.amount,lang) + " " + (v.token ?? "tQMS")],
          [
            tr(sum.excess !== "0" ? "Overpayment" : "Remaining"),
            (sum.excess !== "0" ? sum.excess : sum.remaining) +
              " " +
              (v.token ?? "tQMS"),
          ],
          ["UTC", new Date(tx.time).toISOString()],
          [tr("Transaction hash"), hash],
        ])
      )
        persist(saved.map((r) => (r.id === v.id ? next : r)));
    } catch {
      say("Payment not verified or already linked.");
    } finally {
      wait(false);
    }
  }
  const revision = snapshot.current;
  function persist(rows: Bill[]) {
    if (!archive) return;
    let current;
    try {
      current = localStorage.getItem(key) ?? null;
    } catch {
      say("Browser storage unavailable.");
      return;
    }
    if (current !== revision || snapshot.current !== revision) {
      say("Reload to see changes.");
      return;
    }

    try {
      parseArchive(JSON.stringify(rows));
    } catch {
      say("Invalid amount.");
      return;
    }
    if (!save(key, rows)) {
      say("Browser storage unavailable.");
      return;
    }
    snapshot.current = JSON.stringify(rows);
    update(rows);
    say("");
    return true;
  }
  const picker = useRef<HTMLInputElement>(null);
  async function restore(file: File) {
    if (!archive || busy) return;
    wait(true);
    say("");
    try {
      if (file.size > 262144) throw Error();
      const { added, skipped } = restorePlan(
        await file.text(),
        account,
        demo,
        saved,
      );
      if (!added.length) {
        say("No new invoices.");
        return;
      }
      if (
        !picker.current?.isConnected ||
        !(await decide(
          tr("Restore invoices"),
          tr,
          [
            [tr("New invoices"), String(added.length)],
            [tr("Skipped"), String(skipped)],
            [tr("To"), account],
          ],
          tr("Existing invoices stay unchanged."),
        ))
      )
        return;
      for (const row of added) {
        if (!picker.current?.isConnected) return;
        for (const part of parts(row))
          if (part.hash)
            await verifyPayment(
              {
                ...row,
                amount: part.amount,
                account,
                createdAt: row.createdAt!,
              },
              part.hash,
            );
      }
      if (picker.current?.isConnected && persist([...added, ...saved])) {
        search("");
        setFilter("All");
        say("Invoices restored.");
      }
    } catch {
      say(
        "Restore failed. Check wallet, network, payments and 50-invoice limit.",
      );
    } finally {
      wait(false);
    }
  }
  async function invoice() {
    wait(true);
    say("");
    try {
      rawAmount(amount, token);
      const image = qr.current!.querySelector("canvas")!.toDataURL();
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      doc.setTitle("Qsendra " + id);
      const page = doc.addPage([595, 842]);
      // Render localized labels and user text with the browser's fallback fonts.
      const canvas = document.createElement("canvas");
      canvas.width = 1190;
      canvas.height = 1684;
      const g = canvas.getContext("2d")!;
      g.scale(2, 2);
      g.fillStyle = "#fff";
      g.fillRect(0, 0, 595, 842);
      g.fillStyle = "#274eca";
      g.fillRect(0, 0, 595, 9);
      function line(value: string, y: number, size = 14, blue = false) {
        g.fillStyle = blue ? "#2549bb" : "#14213b";
        g.font = (size >= 20 ? "bold " : "") + size + "px sans-serif";
        g.fillText(value, 40, y, 515);
      }
      g.fillStyle = "#2549bb";
      g.font = "bold 12px sans-serif";
      g.fillText("QMS Testnet / 19480", 410, 56, 145);
      const brand = await doc.embedPng((await import("./receiptLogo")).default);
      line(tr("Invoice") + "   ·   " + id, 108, 26);
      line(
        tr("Date") +
          "   " +
          date +
          "     " +
          tr("Due date") +
          "   " +
          (due || "—"),
        145,
      );
      line(recordAmount(amount,lang) + " " + token, 204, 32, true);
      line(tr("To"), 251, 12, true);
      line(account, 276, 15);
      line(tr("Description"), 318, 12, true);
      const chars = Array.from(note || "—");
      for (let i = 0; i < chars.length; i += 32)
        line(chars.slice(i, i + 32).join(""), 343 + (i / 32) * 22);
      line(tr("Payment link"), 440, 12, true);
      line(link, 463, 12);
      line(
        tr(
          demo
            ? "Preview only · No payment possible"
            : "Testnet only / No monetary value",
        ),
        773,
        15,
        true,
      );
      line(tr("Not proof of payment"), 799);
      g.fillStyle = "#eaf0ff";
      g.beginPath();
      g.roundRect(40, 482, 515, 259, 20);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.roundRect(168, 485, 259, 253, 16);
      g.fill();
      page.drawImage(await doc.embedPng(canvas.toDataURL()), {
        x: 0,
        y: 0,
        width: 595,
        height: 842,
      });
      page.drawImage(brand, { x: 40, y: 775, width: 135, height: 30.6 });
      page.drawImage(await doc.embedPng(image), {
        x: 174,
        y: 107,
        width: 247,
        height: 247,
      });
      const a = document.createElement("a");
      a.download = id + ".pdf";
      a.href = URL.createObjectURL(
        new Blob([new Uint8Array(await doc.save())], {
          type: "application/pdf",
        }),
      );
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      say("Please try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="billTools"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>
        {tr("Invoice")} · PDF / {tr("Saved requests")} ({saved.length})
      </summary>
      <div>
        <strong>
          {id} · {short(account)}
        </strong>
        <label>
          {tr("Description")}
          <input
            maxLength={96}
            autoComplete="off"
            value={note}
            onChange={(e) =>
              describe(
                e.target.value.replace(/[\u202a-\u202e\u2066-\u2069]/g, ""),
              )
            }
          />
        </label>
        <label>
          {tr("Due date")}
          <input
            type="date"
            value={due}
            onChange={(e) => setDue(e.target.value)}
          />
        </label>
        <div hidden ref={qr}>
          <QRCodeCanvas
            value={link}
            size={880}
            level="M"
            fgColor="#101b39"
            marginSize={4}
          />
        </div>
        <small>
          {tr("Not proof of payment")} ·{" "}
          {tr(demo ? "Saved until reload" : "Saved on this device")}
        </small>
        <button
          className="outline"
          disabled={!amount || busy}
          onClick={invoice}
        >
          {busy ? tr("Preparing PDF…") : tr("Invoice") + " · PDF"}
        </button>
        <button
          className="outline"
          disabled={
            !amount ||
            !archive ||
            busy ||
            saved.some(
              (v) => v.id === id && (parts(v).length || v.simulated),
            ) ||
            (saved.length >= 50 && !saved.some((v) => v.id === id))
          }
          onClick={() =>
            persist([
              {
                id,
                date,
                amount,
                token,
                note,
                due,
                createdAt:
                  saved.find(
                    (v) =>
                      v.id === id &&
                      (v.token ?? "tQMS") === token &&
                      v.amount === amount,
                  )?.createdAt ?? Date.now(),
                paid: saved.some(
                  (v) =>
                    v.id === id &&
                    (v.token ?? "tQMS") === token &&
                    v.amount === amount &&
                    v.paid === true,
                ),
              },
              ...saved.filter((v) => v.id !== id),
            ])
          }
        >
          {tr("Save request")}
        </button>
        <button
          className="blue"
          onClick={() => {
            identify(reference());
            describe("");
            setDue("");
            choose("");
            say("");
          }}
        >
          {tr("New request")}
        </button>
        <small role="status">
          {tr(
            archive
              ? message
              : "Archive unavailable. Saving paused to protect existing invoices.",
          )}
        </small>
        <details className="billExport backupTools">
          <summary>{tr("Invoice backup")}</summary>
          <small>
            {tr(
              "Unencrypted file. Includes descriptions and public addresses.",
            )}
          </small>
          <div>
            <button
              type="button"
              disabled={busy || !saved.length}
              onClick={() =>
                download(
                  "Qsendra-" +
                    (demo ? "demo-" : "") +
                    "backup-" +
                    today +
                    ".json",
                  exportInvoices(saved, account, demo, today, tr, "json"),
                  "application/json",
                )
              }
            >
              {tr("Back up all")} ({saved.length})
            </button>
            <button
              type="button"
              disabled={busy || !archive}
              onClick={() => picker.current?.click()}
            >
              {tr("Restore invoices")}
            </button>
          </div>
          <input
            hidden
            style={{ display: "none" }}
            ref={picker}
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void restore(file);
            }}
          />
        </details>
        {!!saved.length && (
          <div className="archiveFilters">
            <input
              type="search"
              aria-label={tr("Search invoices")}
              placeholder={tr("Search invoices")}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label={tr("Status")}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              {["All", "Pending", "Overdue", "Paid"].map((k) => (
                <option key={k} value={k}>
                  {tr(k)}
                </option>
              ))}
            </select>
            <small>
              {visible.length}/{saved.length}
            </small>
            <details className="billExport">
              <summary>
                {tr("Export filtered invoices")} ({visible.length})
              </summary>
              <small>
                {tr(
                  "Unencrypted file. Includes descriptions and public addresses.",
                )}
              </small>
              <div>
                {(["csv", "json"] as const).map((format) => (
                  <button
                    type="button"
                    key={format}
                    disabled={!visible.length || busy}
                    onClick={() =>
                      download(
                        "Qsendra-" +
                          (demo ? "demo-" : "") +
                          "invoices-" +
                          today +
                          "." +
                          format,
                        exportInvoices(
                          visible,
                          account,
                          demo,
                          today,
                          tr,
                          format,
                        ),
                        format === "csv"
                          ? "text/csv;charset=utf-8"
                          : "application/json",
                      )
                    }
                  >
                    {format.toUpperCase()}
                  </button>
                ))}
              </div>
            </details>
          </div>
        )}
        {offline && (
          <small role="status">
            {tr("Suggestions unavailable. Verify by hash.")}
          </small>
        )}
        {visible.map((v) => {
          const list = parts(v),
            sum = balance(v),
            unit = " " + (v.token ?? "tQMS");
          return (
            <div className="billRow" key={v.id}>
              <button
                className="qsBadge"
                disabled={!!list.length || busy}
                aria-pressed={!!v.paid}
                onClick={() =>
                  persist(
                    saved.map((r) =>
                      r.id === v.id
                        ? { ...r, paid: !v.paid, simulated: false }
                        : r,
                    ),
                  )
                }
              >
                {tr(
                  v.paid
                    ? list.length && !v.simulated
                      ? "Confirmed"
                      : v.simulated
                        ? "Paid (demo)"
                        : "Paid (manual)"
                    : list.length
                      ? "Partial payment"
                      : v.due && v.due < today
                        ? "Overdue"
                        : "Pending",
                )}{" "}
                {!v.paid && !list.length && "· " + tr("Manual")}
              </button>
              <button
                onClick={() => {
                  identify(v.id);
                  setDue(v.due);
                  describe(v.note);
                  choose(v.amount, v.token ?? "tQMS");
                  say("");
                }}
              >
                {v.id} · {localNumbers(v.amount,lang)} {v.token ?? "tQMS"} {v.due && " · " + v.due}
              </button>
              <button
                className="blue"
                onClick={async () => {
                  if (await decide(tr("Remove") + " " + v.id + "?", tr))
                    persist(saved.filter((r) => r.id !== v.id));
                }}
              >
                {tr("Remove")}
              </button>
              {v.note && <small className="billNote">{v.note}</small>}
              {list.length > 0 && (
                <div className="billMeter">
                  <div>
                    <span>{tr("Received")}</span>
                    <strong>
                      {localNumbers(sum.received,lang)}
                      {unit}
                    </strong>
                  </div>
                  <progress
                    max="100"
                    value={Math.min(100, sum.percent)}
                    aria-label={tr("Received")}
                  />
                  <div className={sum.excess !== "0" ? "surplus" : ""}>
                    <span>
                      {tr(sum.excess !== "0" ? "Overpayment" : "Remaining")}
                    </span>
                    <strong>
                      {localNumbers(sum.excess !== "0" ? sum.excess : sum.remaining,lang)}
                      {unit}
                    </strong>
                  </div>
                  <details>
                    <summary>
                      {tr("Payments")} · {list.length}
                      {v.simulated ? " · " + tr("Simulation") : ""}
                    </summary>
                    {list.map((p, i) => (
                      <div key={p.hash ?? i}>
                        <span>
                          {localNumbers(p.amount,lang)}
                          {unit}{" "}
                          {p.hash && (
                            <a
                              href={explorer + "/tx/" + p.hash}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {short(p.hash)} ↗
                            </a>
                          )}
                        </span>
                        <button
                          className="blue"
                          disabled={busy}
                          onClick={async () => {
                            if (
                              await decide(
                                tr("Unlink payment") + " · " + v.id + "?",
                                tr,
                                [
                                  [tr("Amount"), recordAmount(p.amount,lang) + unit],
                                  [
                                    tr("Transaction hash"),
                                    p.hash ?? tr("Simulation"),
                                  ],
                                ],
                              )
                            )
                              persist(
                                saved.map((r) =>
                                  r.id === v.id
                                    ? reconcile(
                                        v,
                                        list.filter((_, j) => j !== i),
                                        demo,
                                      )
                                    : r,
                                ),
                              );
                          }}
                        >
                          {tr("Unlink payment")}
                        </button>
                      </div>
                    ))}
                  </details>
                </div>
              )}
              {!v.paid &&
                (list.length >= 16 ? (
                  <small>{tr("Payment limit reached (16).")}</small>
                ) : demo ? (
                  <>
                    <button
                      className="outline"
                      onClick={() => simulate(v, sum.remaining)}
                    >
                      {tr("Simulate payment")}
                    </button>
                    <details className="billNote partDemo">
                      <summary>{tr("Custom amount")}</summary>
                      <div className="archiveFilters">
                        <input
                          aria-label={tr("Custom amount")}
                          maxLength={59}
                          placeholder={sum.remaining + unit}
                        />
                        <button
                          className="outline"
                          onClick={(e) =>
                            simulate(
                              v,
                              (
                                e.currentTarget
                                  .previousElementSibling as HTMLInputElement
                              ).value
                                .trim()
                                .replace(",", "."),
                            )
                          }
                        >
                          {tr("Add payment")}
                        </button>
                      </div>
                    </details>
                  </>
                ) : (
                  !!v.createdAt && (
                    <details className="billNote">
                      <summary>{tr("Verify payment")}</summary>
                      <div className="archiveFilters">
                        <input
                          aria-label={tr("Transaction hash")}
                          placeholder={tr("Transaction hash")}
                          maxLength={66}
                        />
                        <button
                          disabled={busy}
                          className="outline"
                          onClick={(e) =>
                            linkTx(
                              v,
                              (
                                e.currentTarget
                                  .previousElementSibling as HTMLInputElement
                              ).value,
                            )
                          }
                        >
                          {tr("Verify payment")}
                        </button>
                      </div>
                    </details>
                  )
                ))}
              {list.length < 16 &&
                candidates
                  .filter((c) => c.invoiceId === v.id)
                  .slice(0, 3)
                  .map((c) => (
                    <div className="invoiceCandidate" key={c.hash}>
                      <a
                        href={explorer + "/tx/" + c.hash}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {tr("Possible payment")} · {short(c.hash)} ↗
                      </a>
                      <small>
                        {tr(
                          c.ambiguous
                            ? "Multiple matches. Check the sender and time."
                            : "Check the sender before marking this request as paid.",
                        )}
                      </small>
                      <button
                        className="outline"
                        disabled={busy}
                        onClick={() => linkTx(v, c.hash)}
                      >
                        {tr("Verify payment")}
                      </button>
                    </div>
                  ))}
            </div>
          );
        })}
      </div>
    </details>
  );
}
