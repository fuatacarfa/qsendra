import { useLanguage } from "./Language";
import {
  ArrowDownLeft,
  Layers,
  ArrowDownUp,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  CalendarDays,
  RotateCcw,
  Download,
  Search,
} from "lucide-react";
import { useState } from "react";
import { Tx, short, download, demo } from "./payments";
export const date = (ms: number, lang = "en") =>
  new Date(ms).toLocaleString(lang === "en" ? "en-GB" : lang, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
export function display(s: string, lang = "en") {
  const [whole, fraction = ""] = s.split(".");
  return (
    (/^[0-9]+$/.test(whole) ? BigInt(whole).toLocaleString(lang) : whole) +
    (1.1).toLocaleString(lang)[1] +
    fraction.padEnd(2, "0")
  );
}
export default function Activity({
  account,
  items,
  open,
  all,
  more,
  notice,
  hidden,
  contacts,
  compact,
}: {
  account: string;
  items: Tx[];
  open: (t: Tx) => void;
  all: () => void;
  more?: () => void;
  notice: string;
  hidden: boolean;
  contacts: { addr: string; name: string }[];
  compact: boolean;
}) {
  const { tr, lang } = useLanguage();
  const [since, fromDate] = useState("");
  const [until, toDate] = useState("");
  const [oldest, setOldest] = useState(false);
  const [status, setStatus] = useState("All");
  const [filter, setFilter] = useState("All"),
    [search, setSearch] = useState(""),
    [days, setDays] = useState(0),
    [page, setPage] = useState(0);
  const sent = (t: Tx) => account === t.from;
  const kind = (t: Tx) =>
    t.approval
      ? "Token approval"
      : (t.market?.kind ?? (sent(t) ? "Sent" : "Received"));
  const day = 86400000,
    today = Math.floor(Date.now() / day);
  const week = Array.from(
    { length: 7 },
    (_, i) =>
      items.filter(
        (t) =>
          t.status === "Confirmed" &&
          Math.floor(t.time / day) === today - 6 + i,
      ).length,
  );
  const list = items.filter(
    (t) =>
      (status === "All" || t.status === status) &&
      (filter === "All" ||
        kind(t) === filter ||
        (filter === "Liquidity" && kind(t) === "Remove liquidity")) &&
      (!since || t.time >= Date.parse(since)) &&
      (!until || t.time < Date.parse(until) + day) &&
      (!days || Date.now() - t.time < days * 86400000) &&
      [
        t.from,
        t.to,
        t.hash,
        tr(kind(t)),
        t.amount,
        display(t.amount, lang),
        t.market?.first ?? t.token ?? "tQMS",
        ...contacts
          .filter((c) => c.addr === t.from || c.addr === t.to)
          .map((c) => c.name),
        t.market?.first,
        t.market?.second,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  if (!compact)
    list.sort((a, b) => (oldest ? a.time - b.time : b.time - a.time));
  const start = Math.min(
    page * 8,
    Math.max(0, Math.floor((list.length - 1) / 8) * 8),
  );
  function csv() {
    download(
      demo ? "Qsendra-simulation.csv" : "Qsendra.csv",
      "\uFEFF" +
        [
          (demo ? tr("Simulation") + " · " : "") +
            [
              tr("Date") + " UTC",
              tr("From"),
              tr("To"),
              tr("Type"),
              tr("Amount"),
              tr("Token"),
              tr("Quoted amounts"),
              tr("Settled amounts"),
              tr("Token") + " 2",
              tr("Network fee") + " tQMS",
              tr("Status"),
              tr(demo ? "Simulation ID" : "Transaction hash"),
            ].join(","),
          ...list.map((t) =>
            [
              new Date(t.time).toISOString(),
              t.from,
              t.to,
              tr(kind(t)),
              t.amount,
              t.market?.first ?? t.token ?? "tQMS",
              t.market?.actual
                ? (t.market.original ?? "")
                : (t.market?.quote ?? ""),
              t.market?.actual ? t.market.quote : "",
              t.market?.second ?? "",
              t.fee,
              tr(t.status),
              t.hash,
            ].join(","),
          ),
        ].join("\r\n"),
      "text/csv;charset=utf-8",
    );
  }
  return (
    <section className="activity">
      <div className="line">
        {compact ? (
          <>
            <h2>{tr("Recent activity")}</h2>
            <button className="blue" onClick={all}>
              {tr("View all")} <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <h1>{tr("Activity")}</h1>
            <button disabled={!list.length} className="outline" onClick={csv}>
              <Download />
              {tr("Export CSV")}
            </button>
          </>
        )}
      </div>
      {!compact && (
        <>
          <section className="activityWeek">
            <div className="weekStats">
              <small>{tr("Last 7 days")} · UTC</small>
              <strong>
                {hidden
                  ? "••••"
                  : week.reduce((a, b) => a + b, 0).toLocaleString(lang)}
              </strong>
              <span>{tr("Confirmed")}</span>
            </div>
            <div className="weekPlot">
              {week.map((n, i) => {
                const d = new Date((today - 6 + i) * day);
                return (
                  <div
                    className="weekDay"
                    key={i}
                    title={d.toLocaleDateString(lang, { timeZone: "UTC" })}
                  >
                    <div className="barTrack">
                      <span
                        className="dayBar"
                        style={{
                          height:
                            hidden || !n
                              ? 3
                              : Math.max(7, (68 * n) / Math.max(...week, 1)),
                          background: hidden || !n ? "var(--line)" : undefined,
                        }}
                      >
                        <b>
                          {hidden ? "–" : n ? n.toLocaleString(lang) : null}
                        </b>
                      </span>
                    </div>
                    <time dateTime={d.toISOString().slice(0, 10)}>
                      {d.toLocaleDateString(lang, {
                        weekday: "short",
                        timeZone: "UTC",
                      })}
                    </time>
                  </div>
                );
              })}
            </div>
          </section>
          <div className="activityFilters">
            <label>
              {tr("Status")}
              <select
                className="statusChoices"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
              >
                {["All", "Pending", "Confirmed", "Failed"].map((s) => (
                  <option value={s} key={s}>
                    {tr(s)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("Type")}
              <select
                className="kindChoices"
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(0);
                }}
              >
                {["All", "Sent", "Received", "Swap", "Liquidity"].map((s) => (
                  <option value={s} key={s}>
                    {tr(s)}
                  </option>
                ))}
              </select>
            </label>
            <label className="outline">
              <Search />
              <input
                aria-label={tr("Search activity")}
                placeholder={tr("Search address or hash")}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
            </label>
            <details className="historyRange">
              <summary>
                <span className="rangeIcon">
                  <CalendarDays size={17} />
                </span>
                <span className="rangeTitle">
                  {tr("Date range")}
                  {(since || until || days > 0) && (
                    <small>
                      {days
                        ? tr("Last {n} days").replace("{n}", String(days))
                        : (since || "…") + " → " + (until || "…")}
                    </small>
                  )}
                </span>
                <small className="rangeZone">UTC</small>
                <span className="rangeCount">
                  {tr("Transactions")} <b>{list.length}</b>
                </span>
                <ChevronDown size={17} />
              </summary>
              <div>
                <label>
                  {tr("Period")}
                  <select
                    value={days}
                    onChange={(e) => {
                      setDays(+e.target.value);
                      fromDate("");
                      toDate("");
                      setPage(0);
                    }}
                  >
                    {[0, 7, 30, 90].map((n) => (
                      <option key={n} value={n}>
                        {n
                          ? tr("Last {n} days").replace("{n}", String(n))
                          : since || until
                            ? tr("Date range")
                            : tr("All dates")}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {tr("Start date")}
                  <input
                    type="date"
                    max={until || undefined}
                    value={since}
                    onChange={(e) => {
                      fromDate(e.target.value);
                      setDays(0);
                      setPage(0);
                    }}
                  />
                </label>
                <label>
                  {tr("End date")}
                  <input
                    type="date"
                    min={since || undefined}
                    value={until}
                    onChange={(e) => {
                      toDate(e.target.value);
                      setDays(0);
                      setPage(0);
                    }}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={oldest}
                    onChange={(e) => {
                      setOldest(e.target.checked);
                      setPage(0);
                    }}
                  />{" "}
                  {tr("Oldest first")}
                </label>
                <button
                  className="blue"
                  onClick={() => {
                    fromDate("");
                    toDate("");
                    setOldest(false);
                    setDays(0);
                    setSearch("");
                    setFilter("All");
                    setStatus("All");
                    setPage(0);
                  }}
                >
                  <RotateCcw size={14} />
                  {tr("Clear filters")}
                </button>
              </div>
            </details>
          </div>
          <div className="row labels">
            <span>{tr("Type")}</span>
            <span>{tr("Address / Pair")}</span>
            <span>{tr("Date and time · UTC")}</span>
            <span>{tr("Status")}</span>
            <span>{tr("Amount")}</span>
          </div>
        </>
      )}
      {list.slice(start, start + (compact ? 3 : 8)).map((t) => (
        <button key={t.hash} className="row" onClick={() => open(t)}>
          <span>
            {t.market ? (
              <>
                {t.market.kind === "Swap" ? <ArrowDownUp /> : <Layers />}
                {tr(t.market.kind)}
              </>
            ) : sent(t) ? (
              <>
                <ArrowUpRight />
                {tr("Sent")}
              </>
            ) : (
              <>
                <ArrowDownLeft />
                {tr("Received")}
              </>
            )}
          </span>
          <span>
            {t.market
              ? t.market.first +
                (t.market.kind === "Swap" ? " → " : " + ") +
                t.market.second
              : (() => {
                  const addr = sent(t) ? t.to : t.from;
                  const person = contacts.find(
                    (c) => c.addr.toLowerCase() === addr.toLowerCase(),
                  );
                  return (
                    <span title={addr}>
                      {person?.name || short(addr)}
                      <small className="contactHint">
                        {person ? short(addr) : tr("Not in contacts")}
                      </small>
                    </span>
                  );
                })()}
          </span>
          <span>{date(t.time, lang)} UTC</span>
          <span className={t.status}>{tr(t.status)}</span>
          <span>
            {hidden ? (
              "••••"
            ) : t.market ? (
              <b className="marketAmounts">
                {display(t.amount, lang)} {t.market.first}
                <small>
                  {!t.market.actual && "≈ "} {display(t.market.quote, lang)}{" "}
                  {t.market.second}
                </small>
              </b>
            ) : (
              <>
                {t.status === "Failed" ? "" : sent(t) ? "−" : "+"}
                {display(t.amount, lang)} {t.token ?? "tQMS"}
              </>
            )}
          </span>
          {!compact && <ChevronRight />}
        </button>
      ))}
      {!list.length && (
        <p>
          {notice === "Syncing…"
            ? tr(notice)
            : tr(
                items.length ||
                  status !== "All" ||
                  filter !== "All" ||
                  since ||
                  until ||
                  days ||
                  search
                  ? "No matching activity."
                  : "No transactions yet. Send or receive your first payment.",
              )}
        </p>
      )}
      <div className="line meta">
        <small>
          {tr(notice)}
          {!compact &&
            " " + tr("· Filters and export apply to loaded activity.")}
        </small>
        {!compact && (
          <div className="flex">
            {more && (
              <button className="blue" onClick={more}>
                {tr("Load older")}
              </button>
            )}
            <button
              aria-label={tr("Previous page")}
              disabled={!start}
              onClick={() => setPage(start / 8 - 1)}
            >
              <ChevronLeft />
            </button>
            {start / 8 + 1}
            <button
              aria-label={tr("Next page")}
              disabled={start + 8 >= list.length}
              onClick={() => setPage(start / 8 + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
