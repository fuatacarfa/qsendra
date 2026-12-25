import { ChartPie, ChartNoAxesCombined, ChevronDown } from "lucide-react";
import { useState, useEffect } from "react";
import { useLanguage } from "./Language";
import { allocation, dollars } from "./valuation";
import { day, history, summarize } from "./portfolioMetrics";
import type { Position } from "./qwap";
import type { Tx } from "./payments";

function read(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
export default function Insights({
  account,
  rows,
  hidden,
  updated,
  partial,
  usd,
  balances,
  positions,
  prices,
  demo,
}: {
  account: string;
  rows: Tx[];
  hidden: boolean;
  updated: number;
  partial: boolean;
  usd: number | null;
  balances: (bigint | undefined)[];
  positions: Position[];
  prices: Record<string, number>;
  demo: boolean;
}) {
  const { lang, tr } = useLanguage();
  const key = "qs-history-19480-" + account.toLowerCase();
  const now = Date.now(),
    today = Math.floor(now / day);
  const [period, range] = useState(7),
    [saved, setSaved] = useState(() => (demo ? null : read(key))),
    [error, fail] = useState(false),
    [selected, select] = useState<number>();
  const [panel, open] = useState("");
  useEffect(() => {
    if (demo) return;
    function sync(e: StorageEvent) {
      if (e.key === null || e.key === key) {
        setSaved(read(key));
        select(undefined);
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [demo, key]);
  const enabled = Array.isArray(saved);
  useEffect(() => {
    if (!enabled || demo || hidden || partial || !updated || usd == null)
      return;
    try {
      const previous = read(key);
      if (!Array.isArray(previous)) {
        setSaved(null);
        return;
      }
      const d = Math.floor(updated / day);
      const next = history(
        [...history(previous, today).filter(([date]) => date !== d), [d, usd]],
        today,
      );
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      fail(false);
    } catch {
      fail(true);
    }
  }, [enabled, updated, usd, partial, key, hidden, demo, today]);
  if (hidden) return null;
  const start = today - period + 1;
  const points = history(
    demo && usd != null
      ? Array.from({ length: 30 }, (_, i) => [
          today - i,
          usd * (1 - 0.004 * i + 0.023 * Math.sin(i)),
        ])
      : saved,
    today,
  ).filter(([d]) => d >= start);
  const point = points.find(([d]) => d === selected) || points.at(-1);
  const max = Math.max(1, ...points.map(([, v]) => v));
  const date = (d: number) =>
    new Date(d * day).toLocaleDateString(lang, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  const fmt = (s: string) =>
    Number(s).toLocaleString(lang, { maximumSignificantDigits: 9 });
  const values =
    updated && usd != null
      ? allocation(balances as bigint[], positions, prices)
      : null;
  const stats =
    panel === "stats" ? summarize(rows, account, start * day, now, demo) : null;
  return (
    <div className="insights">
      <div className="insNav">
        {["history", "stats"].map((id) => (
          <button
            key={id}
            type="button"
            aria-expanded={panel === id}
            onClick={() => open(panel === id ? "" : id)}
          >
            {id === "history" ? (
              <ChartNoAxesCombined size={17} />
            ) : (
              <ChartPie size={17} />
            )}
            {tr(id === "history" ? "Value history" : "Analytics")}
            <ChevronDown size={14} />
          </button>
        ))}
      </div>
      {panel && (
        <div className="insBody">
          <div className="insTop">
            <small>
              {date(start)} – {date(today)} · UTC
            </small>
            <div>
              {[7, 30].map((n) => (
                <button
                  key={n}
                  aria-pressed={period === n}
                  onClick={() => {
                    range(n);
                    select(undefined);
                  }}
                >
                  {n} {tr("days")}
                </button>
              ))}
            </div>
          </div>
          {panel === "history" && (
            <>
              {!demo && (
                <label>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => {
                      try {
                        if (e.target.checked) {
                          localStorage.setItem(key, "[]");
                          setSaved([]);
                        } else {
                          localStorage.removeItem(key);
                          setSaved(null);
                        }
                        fail(false);
                      } catch {
                        fail(true);
                      }
                    }}
                  />
                  {tr("Save daily values here. Turn off to erase.")}
                </label>
              )}
              {error && <small role="alert">{tr("Unavailable")}</small>}
              {point && (
                <>
                  <div className="insRow">
                    <small>
                      {date(point[0])} · UTC ·{" "}
                      {tr(demo ? "Simulation" : "Estimated total")}
                    </small>
                    <b>{dollars(point[1], lang)}</b>
                  </div>
                  {points.length > 1 &&
                    points[0][1] > 0 &&
                    point[0] > points[0][0] && (
                      <small>
                        {date(points[0][0])} → {date(point[0])} ·{" "}
                        {(point[1] / points[0][1] - 1).toLocaleString(lang, {
                          style: "percent",
                          signDisplay: "exceptZero",
                          maximumFractionDigits: 2,
                        })}
                      </small>
                    )}
                  <div className="insGraph">
                    {Array.from({ length: period }, (_, i) => {
                      const d = start + i,
                        v = points.find(([x]) => x === d)?.[1];
                      return v === undefined ? (
                        <span key={d} />
                      ) : (
                        <button
                          key={d}
                          aria-label={date(d) + " " + dollars(v, lang)}
                          aria-pressed={d === point[0]}
                          onFocus={() => select(d)}
                          onClick={() => select(d)}
                        >
                          <span
                            className="valueBar"
                            style={{
                              height: Math.max(2, (100 * v) / max) + "%",
                            }}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <div className="insRow">
                    <small>{date(start)}</small>
                    <small>{date(today)}</small>
                  </div>
                </>
              )}
            </>
          )}
          {stats && (
            <>
              {values && usd != null && usd > 0 && (
                <details open>
                  <summary>{tr("Token allocation")}</summary>
                  {Object.entries(values)
                    .sort((a, b) => b[1] - a[1])
                    .map(([s, v]) => (
                      <div className="insSplit" key={s}>
                        <b>{s}</b>
                        <div>
                          <span
                            className="valueBar"
                            style={{ width: (100 * v) / usd + "%" }}
                          />
                        </div>
                        <span>
                          {(v / usd).toLocaleString(lang, {
                            style: "percent",
                            maximumFractionDigits: 1,
                          })}
                        </span>
                      </div>
                    ))}
                </details>
              )}
              <small>
                {tr("Loaded activity only")} · UTC · {date(start)} –{" "}
                {date(today)}
              </small>
              <details>
                <summary>
                  {tr("Network fee")} ·{" "}
                  {stats.count ? fmt(stats.gas) + " tQMS" : "—"}
                </summary>
                <small>
                  {tr("Transactions")} · {stats.count}
                  {stats.count > 0 && (
                    <>
                      {" "}
                      · {tr("Average fee")} ≈ {fmt(stats.average)} tQMS
                    </>
                  )}
                  {stats.missing > 0 && (
                    <>
                      {" "}
                      · {tr("Unavailable")} · {stats.missing}
                    </>
                  )}
                </small>
                {stats.fees.map(([k, v]) => (
                  <div key={k} className="insRow">
                    {tr(k)}
                    <b>{fmt(v)} tQMS</b>
                  </div>
                ))}
              </details>
              <details>
                <summary>
                  {tr("Liquidity")} · {stats.flows.length}
                </summary>
                {!stats.flows.length && <small>{tr("Unavailable")}</small>}
                {stats.flows.map((f) => (
                  <div key={f.pair}>
                    <strong>{f.pair}</strong>
                    {f.lines.map((l) => (
                      <div className="insRow" key={l.kind + l.s}>
                        {tr(
                          l.kind === "Liquidity"
                            ? "Add liquidity"
                            : "Remove liquidity",
                        )}
                        <b>
                          {fmt(l.value)} {l.s}
                        </b>
                      </div>
                    ))}
                  </div>
                ))}
              </details>
              <details>
                <summary>
                  {tr("Swap")} · {stats.swaps.length}
                </summary>
                {stats.swaps.map((t) => {
                  const m = t.market!;
                  return (
                    <div key={t.hash}>
                      <div className="insRow">
                        {fmt(t.amount)} {m.first} → {fmt(m.quote)} {m.second}
                      </div>
                      <small>
                        {date(Math.floor(t.time / day))} · 1 {m.first} ≈{" "}
                        {fmt(String(Number(m.quote) / Number(t.amount)))}{" "}
                        {m.second}
                      </small>
                    </div>
                  );
                })}
              </details>
            </>
          )}
        </div>
      )}
    </div>
  );
}
