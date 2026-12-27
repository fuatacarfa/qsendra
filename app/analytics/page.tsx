"use client";
import PoolChart from "./PoolChart";
import Trends from "./Trends";
import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  SunMoon,
  ArrowLeft,
} from "lucide-react";
import { formatEther } from "ethers";
import Language, { useLanguage } from "../Language";
import Wordmark from "../Wordmark";
import QmsMark from "../QmsMark";
import { day, type aggregate } from "../metrics";
import "./panel.css";

export default function Analytics() {
  const { tr, lang,localPath } = useLanguage();
  useEffect(() => {
    document.title = tr("Analytics") + " · Qsendra";
  }, [lang]);
  const [kind, filterKind] = useState(-1);
  useEffect(() => {
    let last = Date.now();
    function renew() {
      if (!document.hidden && Date.now()-last>=300000) {
        last=Date.now();
        refreshPools(t=>t+1);
      }
    }
    const timer = setInterval(renew,300000);
    document.addEventListener("visibilitychange",renew);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",renew)};
  },[]);
  const [requested, go] = useState(1);
  const [days, range] = useState(30),
    [poolTick, refreshPools] = useState(0),
    [tick, refresh] = useState(0),
    [data, set] = useState<
      | (ReturnType<typeof aggregate> & { page: number; previous?: number[] })
      | null
    >(null),
    [error, fail] = useState(false);
  useEffect(() => {
    const update = () => {
      if (!document.hidden) refresh((t) => t + 1);
    };
    const timer = setInterval(update, 15000);
    document.addEventListener("visibilitychange", update);
    const c = new AbortController();
    if (data?.daily.length !== days) fail(false);
    set((prev) => (prev?.daily.length === days ? prev : null));
    fetch(
      "/api/analytics?days=" +
        days +
        (requested > 1 ? "&page=" + requested : "") + (kind >= 0 ? "&kind=" + kind : ""),
      { signal: AbortSignal.any([c.signal, AbortSignal.timeout(12000)]) },
    )
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        if (!c.signal.aborted) {
          if (
            v.daily?.length !== days ||
            !Array.isArray(v.recent) ||
            !Array.isArray(v.counts) ||
            v.page !== requested
          )
            throw Error();
          fail(false);
          const last = Math.max(1, Math.ceil((kind < 0 ? v.total : v.counts[kind]) / 15));
          if (requested > last) go(last);
          else set(v);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
      c.abort();
    };
  }, [days, tick, requested, kind]);
  const fmt = (time: number, full = false) =>
    new Date(time).toLocaleString(lang, {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      ...(full ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
    });

  const matches = data ? kind < 0 ? data.total : data.counts[kind] : 0;
  const size = 15,
    pages = Math.ceil(matches / size);
  const page = data?.page ?? 1;
  const start = Math.max(1, Math.min(page - 1, pages - 2));
  function pager(bottom = false) {
    function select(n: number) {
      go(n);
      if (bottom)
        document.querySelector(".paRecent")?.scrollIntoView({ block: "start" });
    }
    return (
      pages > 1 && (
        <div className="txPages">
          <button
            aria-label={tr("Previous page")}
            disabled={page === 1}
            onClick={() => select(page - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          {Array.from({ length: Math.min(3, pages) }, (_, i) => i + start).map(
            (n) => (
              <button
                key={n}
                aria-current={page === n ? "page" : undefined}
                onClick={() => select(n)}
              >
                {n}
              </button>
            ),
          )}
          <button
            aria-label={tr("Next page")}
            disabled={page === pages}
            onClick={() => select(page + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )
    );
  }
  const kinds = [
    "Transfers",
    "Swaps",
    "Liquidity deposits",
    "Token approvals",
    "Liquidity withdrawals",
    "tQMS ↔ WQMS",
  ].map(tr);
  const amount = (wei: string) => {
    const n = Number(formatEther(wei));
    return n > 0 && n < 0.000001
      ? "<" + (0.000001).toLocaleString(lang, { maximumFractionDigits: 6 })
      : n.toLocaleString(lang, { maximumFractionDigits: 6 });
  };
  return (
    <div className="app">
      <div className="qsPanel">
        <div className="paTop">
          <a href={localPath("/")} aria-label="Qsendra" className="logo">
            <Wordmark />
          </a>
          <Language />
          <button
            title={tr("Switch theme")}
            onClick={() => {
              const root = document.documentElement;
              const dark = root.dataset.theme !== "dark";
              root.dataset.theme = dark ? "dark" : "light";
              try {
                localStorage.setItem("qs-theme", String(dark));
              } catch {}
            }}
          >
            <SunMoon />
          </button>
        </div>
        <div className="paRow">
          <a href={localPath("/")}>
            <ArrowLeft /> {tr("Overview")}
          </a>
          <div className="paRange">
            {[7, 30].map((n) => (
              <button
                key={n}
                aria-pressed={days === n}
                onClick={() => {
                  go(1);
                  range(n);
                }}
              >
                {n} {tr("days")}
              </button>
            ))}
          </div>
        </div>
        <div className="paHero">
          <svg viewBox="0 0 600 320" aria-hidden="true">
            {Array.from({ length: 80 }, (_, i) => (
              <path
                key={i}
                d={`M0 ${330 + i} C260 ${270 - i * 5} 340 ${-220 + i * 8} 630 ${130 - i * 2}`}
                fill="none"
                stroke="#adceff"
                strokeWidth=".7"
              />
            ))}
          </svg>
          <div>
            <QmsMark /> QMS Testnet
          </div>
          <h1>{tr("Analytics")}</h1>
          <p>{tr("Confirmed QMS Testnet activity. Simulation excluded.")}</p>
        </div>
        <div className="paRow">
          <span>
            {data
              ? fmt(data.start) + " – " + fmt(data.now, true) + " UTC"
              : error
                ? tr("Data unavailable")
                : "…"}
          </span>
          <button title={tr("Refresh")} onClick={() => {refresh(t=>t+1);refreshPools(t=>t+1)}}>
            <RefreshCw />
          </button>
        </div>

        {error && data && (
          <p role="alert">
            {tr("Unable to refresh. Try again.")} ·{" "}
            {tr("Last successful update")} {fmt(data.now, true)} UTC
          </p>
        )}
        {data && (
          <>
            <section className="appVolume">
              <div><h2>Qsendra · {tr("App submissions")}</h2>
              <strong>{(data.total-data.historical).toLocaleString(lang)}</strong></div>
              <div><h2>{tr("Verified history")}</h2><strong>{data.historical.toLocaleString(lang)}</strong></div>
              <p>{tr("The chain confirms transactions, not the interface used.")}</p>
            </section>
            <Trends
              now={data.now}
              previous={data.previous}
              daily={data.daily}
            />
            {!data.total && <p>{tr("No transactions in this period.")}</p>}
            <div className="paNumbers">
              {[
                data.wallets,
                data.total,
                amount(data.volume),
                data.counts[1],
                data.counts[2],
              ].map((n, i) => (
                <div key={i}>
                  <span>
                    {
                      [
                        tr("Active wallets"),
                        tr("Transactions"),
                        tr("Payments") + " · tQMS",
                        kinds[1],
                        kinds[2],
                      ][i]
                    }
                  </span>
                  <strong
                    title={i === 2 ? formatEther(data.volume) : undefined}
                  >
                    {n.toLocaleString(lang)}
                  </strong>
                </div>
              ))}
            </div>
            <div className="paGrid">
              <div>
                <h2>{tr("Daily transactions")}</h2>
                <div className="chartWindow" dir="rtl">
                  <div
                    dir="ltr"
                    style={{
                      minWidth:
                        data.daily.length *
                        (String(Math.max(...data.daily)).length * 7 + 5),
                    }}
                  >
                    <div className="paBars">
                      {!data.total && (
                        <p>{tr("No confirmed transactions in this period.")}</p>
                      )}
                      {data.daily.map((n, i) => (
                        <div
                          key={i}
                          title={fmt(data.start + i * day) + " · " + n}
                          style={{
                            height:
                              (100 * n) / Math.max(...data.daily, 1) + "%",
                          }}
                        >
                          {!!n && <small>{n}</small>}
                        </div>
                      ))}
                    </div>
                    <div className="paRow">
                      <span>{fmt(data.start)}</span>
                      <span>{fmt(data.now)}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div>
                <h2>{tr("Transaction mix")}</h2>
                {kinds.map((name, i) => (
                  <div key={i}>
                    <div className="paRow">
                      {name}
                      <b>
                        {(data.counts[i] || 0).toLocaleString(lang)}{" "}
                        {data.total > 0 && (
                          <small>
                            ·{" "}
                            {(
                              (data.counts[i] || 0) / data.total
                            ).toLocaleString(lang, {
                              style: "percent",
                              maximumFractionDigits: 1,
                            })}
                          </small>
                        )}
                      </b>
                    </div>
                    <div className="paTrack">
                      <div
                        style={{
                          width:
                            (100 * (data.counts[i] || 0)) / (data.total || 1) +
                            "%",
                          background: [
                            "var(--blue)",
                            "#9070ee",
                            "#16aa91",
                            "#e89025",
                            "#de6580",
                            "#3496cf",
                          ][i],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="paRecent">
              <div className="txTitle">
                <h2>
                  {tr("Transactions")} · {matches}
                </h2>
                <select className="typeFilter" aria-label={tr("Transaction mix")} value={kind} onChange={e=>{go(1);filterKind(Number(e.target.value));set(null);}}>
                  <option value={-1}>{tr("All")}</option>
                  {kinds.map((label,index)=><option key={index} value={index}>{label}</option>)}
                </select>
                {pager()}
              </div>
              <p>
                {tr("The chain confirms transactions, not the interface used.")}
              </p>
              {!matches && (
                <p>{tr("No confirmed transactions in this period.")}</p>
              )}
              {data.recent.map((r) => (
                <a
                  key={r.hash}
                  href={"https://testnet.qmsscan.io/tx/" + r.hash}
                  target="_blank"
                  rel="noreferrer"
                >
                  <b>
                    {kinds[r.kind]}
                    {r.historical && (
                      <small style={{ display: "block", color: "var(--soft)" }}>
                        {tr("Verified history")}
                      </small>
                    )}
                  </b>
                  <span>{fmt(r.time, true)} UTC</span>
                  <span className="chainAmount">
                    {r.kind ? (
                      r.amounts ? (
                        <>
                          {r.kind === 3 && (
                            <small>{tr("Spending limit")}</small>
                          )}
                          {r.amounts.replace(
                            /(\d+)\.(\d+)/g,
                            (_, i, d) => i + (1.1).toLocaleString(lang)[1] + d,
                          )}
                        </>
                      ) : (
                        "—"
                      )
                    ) : (
                      amount(r.wei) + " tQMS"
                    )}
                  </span>
                  <code>
                    {r.hash.slice(0, 8)}…{r.hash.slice(-6)} ↗
                  </code>
                </a>
              ))}
              {pager(true)}
            </div>
          </>
        )}
        <p>
          {tr(
            "Active wallets count distinct senders. Payments include direct transfers only.",
          )}
        </p>
        <section className="poolContext">
          <h2>{tr("Qwap market")}</h2>
          <p>{tr("Selected pool only. This volume includes trades from other apps.")}</p>
          <PoolChart days={days} tick={poolTick} />
        </section>
      </div>
    </div>
  );
}
