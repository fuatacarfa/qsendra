import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Check,
  Download,
  Search,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { Tx, short, download, demo } from "./payments";
export const date = (ms: number) =>
  new Date(ms).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
export function display(s: string) {
  const [whole, fraction = ""] = s.split(".");
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + "." + fraction.padEnd(2, "0")
  );
}
export default function Activity({
  account,
  items,
  open,
  all,
  more,
  notice,
  compact,
}: {
  account: string;
  items: Tx[];
  open: (t: Tx) => void;
  all: () => void;
  more?: () => void;
  notice: string;
  compact: boolean;
}) {
  const [filter, setFilter] = useState("All"),
    [search, setSearch] = useState(""),
    [days, setDays] = useState(0),
    [page, setPage] = useState(0);
  const sent = (t: Tx) => account === t.from;
  const list = items.filter(
    (t) =>
      (filter === "All" || sent(t) === (filter === "Sent")) &&
      (!days || Date.now() - t.time < days * 86400000) &&
      (t.from + t.to + t.hash)
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  const start = Math.min(
    page * 8,
    Math.max(0, Math.floor((list.length - 1) / 8) * 8),
  );
  function csv() {
    download(
      demo ? "Qsendra-simulation.csv" : "Qsendra.csv",
      [
        (demo ? "DEMO ONLY · " : "") +
          "Time UTC,From,To,Amount QMS,Fee QMS,Status,Hash",
        ...list.map((t) =>
          [
            new Date(t.time).toISOString(),
            t.from,
            t.to,
            t.amount,
            t.fee,
            t.status,
            t.hash,
          ].join(","),
        ),
      ].join("\r\n"),
      "text/csv",
    );
  }
  return (
    <section className="activity">
      <div className="line">
        {compact ? (
          <>
            <h2>Recent activity</h2>
            <button className="blue" onClick={all}>
              View all <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <h1>Activity</h1>
            <button disabled={!list.length} className="outline" onClick={csv}>
              <Download />
              Export CSV
            </button>
          </>
        )}
      </div>
      {!compact && (
        <>
          <div className="filters">
            <div className="tabs">
              {["All", "Sent", "Received"].map((x) => (
                <button
                  key={x}
                  className={filter === x ? "active" : ""}
                  onClick={() => {
                    setPage(0);
                    setFilter(x);
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
            <label className="outline">
              <Search />
              <input
                aria-label="Search activity"
                placeholder="Search address or hash"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
            </label>
            <Period
              days={days}
              choose={(d) => {
                setDays(d);
                setPage(0);
              }}
            />
          </div>
          <div className="row labels">
            <span>Type</span>
            <span>Address</span>
            <span>Date and time · UTC</span>
            <span>Status</span>
            <span>Amount</span>
          </div>
        </>
      )}
      {list.slice(start, start + (compact ? 3 : 8)).map((t) => (
        <button key={t.hash} className="row" onClick={() => open(t)}>
          <span>
            {sent(t) ? (
              <>
                <ArrowUpRight />
                Sent
              </>
            ) : (
              <>
                <ArrowDownLeft />
                Received
              </>
            )}
          </span>
          <span>{short(sent(t) ? t.to : t.from)}</span>
          <span>{date(t.time)}</span>
          <span className={t.status}>{t.status}</span>
          <span>
            {t.status === "Failed" ? "" : sent(t) ? "−" : "+"}
            {display(t.amount)} QMS
          </span>
          {!compact && <ChevronRight />}
        </button>
      ))}
      {!list.length && (
        <p>{notice === "Syncing…" ? notice : "No matching QMS transfers."}</p>
      )}
      <div className="line meta">
        <small>
          {notice}
          {!compact && " · Filters and export apply to loaded transfers."}
        </small>
        {!compact && (
          <div className="flex">
            {more && (
              <button className="blue" onClick={more}>
                Load older
              </button>
            )}
            <button
              aria-label="Previous page"
              disabled={!start}
              onClick={() => setPage(start / 8 - 1)}
            >
              <ChevronLeft />
            </button>
            {start / 8 + 1}
            <button
              aria-label="Next page"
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

function Period({
  days,
  choose,
}: {
  days: number;
  choose: (d: number) => void;
}) {
  const box = useRef<HTMLDetailsElement>(null);
  const label = (n: number) => (n ? "Last " + n + " days" : "All dates");
  function close() {
    const el = box.current;
    if (el) {
      el.open = false;
      el.querySelector("summary")?.focus();
    }
  }
  useEffect(() => {
    function outside(e: Event) {
      const el = box.current;
      if (el?.open && !el.contains(e.target as Node)) el.open = false;
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <details
      ref={box}
      className="period"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
          e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        const el = e.currentTarget;
        if (e.key === "Escape" && el.open) {
          e.preventDefault();
          close();
        }
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          el.open = true;
          const options = Array.from(el.querySelectorAll("button"));
          const i = options.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          options[
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? options.length - 1
                : i < 0
                  ? [0, 7, 30, 90].indexOf(days)
                  : (i + (e.key === "ArrowDown" ? 1 : -1) + options.length) %
                    options.length
          ].focus();
        }
      }}
    >
      <summary className="outline" aria-label={"Period, " + label(days)}>
        {label(days)}
        <ChevronDown aria-hidden />
      </summary>
      <div role="group" aria-label="Period">
        {[0, 7, 30, 90].map((n) => (
          <button
            key={n}
            aria-pressed={days === n}
            onClick={() => {
              choose(n);
              close();
            }}
          >
            {label(n)}
            {days === n && <Check aria-hidden />}
          </button>
        ))}
      </div>
    </details>
  );
}
