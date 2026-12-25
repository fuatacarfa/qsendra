import { ChartPie, ChartNoAxesCombined, ChevronDown } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useLanguage } from "./Language";
import { allocation, dollars } from "./valuation";
import { day, history, summarize } from "./portfolioMetrics";
import type { Position } from "./qwap";
import type { Tx } from "./payments";
import { comparePool } from "./poolHistory";
import { pools } from "./qwap";
import { TokenIcon } from "./Markets";

function PoolComparison({
  period,
  positions,
}: {
  period: number;
  positions: Position[];
}) {
  const { tr, lang } = useLanguage();
  const [id, choose] = useState(positions[0]?.id || pools["USDT-tQMS"]);
  const [result, show] = useState<Awaited<
    ReturnType<typeof comparePool>
  > | null>();
  const [busy, wait] = useState(false);
  const fmt = (n: number) =>
    n.toLocaleString(lang, {
      style: "percent",
      maximumFractionDigits: 5,
      signDisplay: "exceptZero",
    });
  return (
    <details className="poolBenchmark">
      <summary>{tr("Pool comparison")}</summary>
      <small>{tr("Pool model only. Excludes your deposits and gas.")}</small>
      <div className="insRow">
        <select
          aria-label={tr("Liquidity")}
          value={id}
          disabled={busy}
          onChange={(e) => {
            choose(e.target.value);
            show(undefined);
          }}
        >
          {Object.entries(pools).map(([pair, address]) => (
            <option key={address} value={address}>
              {pair.replace("-", " / ")}
            </option>
          ))}
        </select>
        <button
          disabled={busy}
          onClick={async () => {
            wait(true);
            show(undefined);
            try {
              show(await comparePool(id, period));
            } catch {
              show(null);
            } finally {
              wait(false);
            }
          }}
        >
          {busy ? tr("Please wait…") : tr("Compare")} · {period} {tr("days")}
        </button>
      </div>
      <div role="status">
        {result === null ? (
          <small>{tr("Unavailable")}</small>
        ) : (
          result && (
            <>
              <div className="insRow">
                {tr("Impermanent loss (excl. fees)")}
                <b>{fmt(result.il)}</b>
              </div>
              <div className="insRow">
                {tr("LP vs holding")}
                <b>{fmt(result.vsHold)}</b>
              </div>
              <small>
                QMS Testnet · #{result.start} → #{result.end}
              </small>
            </>
          )
        )}
      </div>
    </details>
  );
}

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
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollLeft = node.scrollWidth;
  }, [panel, period, hidden, enabled, demo]);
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
  const focusDay =
    selected !== undefined && selected >= start && selected <= today
      ? selected
      : (points.at(-1)?.[0] ?? today);
  const valueFor = (d: number) => points.find(([x]) => x === d)?.[1];
  const focusValue = valueFor(focusDay);
  const max = Math.max(0, ...points.map(([, v]) => v)) || 1;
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
            onClick={() => {
              select(undefined);
              open(panel === id ? "" : id);
            }}
          >
            {id === "history" ? (
              <ChartNoAxesCombined size={17} />
            ) : (
              <ChartPie size={17} />
            )}
            {tr(id === "history" ? "Value history" : "Breakdown")}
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
              {(enabled || demo) && (
                <>
                  <div className="dayReading" aria-live="polite">
                    <span>
                      {new Date(focusDay * day).toLocaleDateString(lang, {
                        weekday: "short",
                        day: "numeric",
                        month: "long",
                        timeZone: "UTC",
                      })}
                    </span>
                    <strong>
                      {focusValue === undefined
                        ? tr("No record")
                        : dollars(focusValue, lang)}
                    </strong>
                    {focusValue !== undefined &&
                      points[0]?.[1] > 0 &&
                      focusDay > points[0][0] && (
                        <small>
                          {date(points[0][0])} → {date(focusDay)} ·{" "}
                          {(focusValue / points[0][1] - 1).toLocaleString(
                            lang,
                            {
                              style: "percent",
                              maximumFractionDigits: 2,
                              signDisplay: "exceptZero",
                            },
                          )}
                        </small>
                      )}
                  </div>
                  <div className="dayScroll" ref={scroller}>
                    <div className="insGraph" data-days={period}>
                      {Array.from({ length: period }, (_, i) => {
                        const d = start + i,
                          v = valueFor(d),
                          label =
                            date(d) +
                            " · " +
                            (v === undefined
                              ? tr("No record")
                              : dollars(v, lang));
                        return (
                          <button
                            key={d}
                            aria-label={label}
                            title={label}
                            aria-pressed={d === focusDay}
                            onPointerEnter={() => select(d)}
                            onClick={() => select(d)}
                            onFocus={() => select(d)}
                          >
                            <span className="daySlot">
                              {v !== undefined ? (
                                <span
                                  className="valueBar"
                                  style={{
                                    height: Math.max(2, (v / max) * 100) + "%",
                                  }}
                                />
                              ) : (
                                <span className="emptyDay">–</span>
                              )}
                            </span>
                            <span className="dayTick">
                              {new Date(d * day).getUTCDate().toLocaleString(lang)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <small>
                    {tr(demo ? "Simulation" : "Estimated total")} · UTC
                  </small>
                </>
              )}
            </>
          )}
          {stats && (
            <>
              {values &&
                usd != null &&
                usd > 0 &&
                (() => {
                  const list = Object.entries(values).sort(
                    (a, b) => b[1] - a[1],
                  );
                  const colors = [
                    "#527eff",
                    "#15b9a1",
                    "#a079f5",
                    "#e8a344",
                    "#df6995",
                    "#51b3db",
                  ];
                  return (
                    <div className="mix">
                      <strong>{tr("Token allocation")}</strong>
                      <div className="mixTrack">
                        {list.map(([s, v], i) => (
                          <span
                            key={s}
                            style={{
                              background: colors[i],
                              width: (v / usd) * 100 + "%",
                            }}
                          />
                        ))}
                      </div>
                      <div className="mixKeys">
                        {list.map(([s, v], i) => (
                          <div className="insSplit" key={s}>
                            <span style={{ background: colors[i] }} />
                            <TokenIcon symbol={s} />
                            {s}
                            <b>
                              {(v / usd).toLocaleString(lang, {
                                style: "percent",
                                maximumFractionDigits: 1,
                              })}
                            </b>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              <small>{tr("Loaded activity only")}</small>
              <div className="metricTiles">
                <details>
                  <summary>
                    {tr("Network fee")}
                    <b>
                      {stats.count
                        ? Number(stats.gas).toLocaleString(lang, {
                            maximumSignificantDigits: 4,
                          }) + " tQMS"
                        : "—"}
                    </b>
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
                    {tr("Active pairs")}
                    <b>{stats.flows.length}</b>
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
                    {tr("Swaps")}
                    <b>{stats.swaps.length}</b>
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
              </div>
              {!demo && (
                <PoolComparison
                  key={period}
                  period={period}
                  positions={positions}
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
