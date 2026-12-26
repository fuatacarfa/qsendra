import { useEffect, useState } from "react";
import { pools } from "../qwap";
import { useLanguage } from "../Language";
import { dollars } from "../valuation";
import type { Point } from "../api/pool-series/series";
import PoolComparison from "../PoolComparison";
type Series = { start: number; end: number; total: number; points: Point[] };
export default function PoolChart({
  days,
  tick,
}: {
  days: number;
  tick: number;
}) {
  const [pair, set] = useState("USDT-tQMS"),
    [metric, select] = useState<"volume" | "tvl">("volume");
  const { tr } = useLanguage();
  return (
    <section className="poolChart">
      <div className="poolTools">
        <div className="poolPicker">
          {pair.split("-").map((s) => (
            <img
              className="coinGlyph"
              key={s}
              alt=""
              width="27"
              height="27"
              src={"/tokens/" + s + ".png"}
            />
          ))}
          <select
            aria-label={tr("Liquidity")}
            value={pair}
            onChange={(e) => set(e.target.value)}
          >
            {Object.keys(pools).map((k) => (
              <option key={k} value={k}>
                {k.replace("-", " / ")}
              </option>
            ))}
          </select>
        </div>
        <div className="paRange">
          {(["volume", "tvl"] as const).map((k) => (
            <button
              key={k}
              aria-pressed={metric === k}
              onClick={() => select(k)}
            >
              {k === "tvl" ? "TVL" : tr("Swap volume")}
            </button>
          ))}
        </div>
      </div>
      <Plot
        key={pair + metric + days + ":" + tick}
        {...{ pair, metric, days }}
      />
      <PoolComparison
        key={pair + days}
        period={days}
        positions={[]}
        initial={pools[pair]}
      />
    </section>
  );
}
function Plot({
  pair,
  metric,
  days,
}: {
  pair: string;
  metric: "volume" | "tvl";
  days: number;
}) {
  const { tr, lang } = useLanguage();
  const [data, update] = useState<Series | null>(),
    [hover, point] = useState<number | null>(null);
  useEffect(() => {
    const c = new AbortController();
    fetch(
      "/api/pool-series?pair=" + pair + "&days=" + days + "&metric=" + metric,
      { signal: AbortSignal.any([c.signal, AbortSignal.timeout(48000)]) },
    )
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        if (!v.points?.length) throw Error();
        update(v);
      })
      .catch(() => {
        if (!c.signal.aborted) update(null);
      });
    return () => c.abort();
  }, [pair, days, metric]);
  if (!data)
    return (
      <div className="plotWait" role="status">
        Qwap · {data === null ? tr("Data unavailable") : tr("Please wait…")}
      </div>
    );
  const { points, start, end, total } = data,
    n = points.length,
    vol = metric === "volume",
    values = points.map((p) => p[metric]),
    valid = values.filter((v): v is number => v !== null);
  const min = vol || !valid.length ? 0 : Math.min(...valid),
    max = Math.max(0, ...valid),
    money = (v: number | null) => dollars(v, lang);
  const stamp = (t: number, full = false) =>
    new Date(t).toLocaleString(lang, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
      ...(full ? { hour: "2-digit", minute: "2-digit" } : {}),
    });
  const pct = (v: number) =>
    max === min
      ? vol
        ? 0
        : 50
      : ((v - min) / (max - min)) * 86 + (vol ? 0 : 5);
  const label = (i: number) =>
    (vol ? stamp(points[i - 1]?.time ?? start, true) + " – " : "") +
    stamp(points[i].time, true) +
    " UTC";
  const main = hover === null ? (vol ? total : values[n - 1]) : values[hover];
  return (
    <>
      <div className="poolCaption">
        {hover === null
          ? "Qwap · " + (vol ? tr("Swap volume") : tr("Total value locked"))
          : label(hover)}
      </div>
      <div className="poolValue">{money(main)}</div>
      <div
        className="poolPlot"
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") point(null);
        }}
        onBlur={() => point(null)}
      >
        {!vol && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {values.map((v, i) => {
              const prev = values[i - 1];
              return v !== null && prev != null ? (
                <line
                  key={i}
                  x1={((i - 0.5) * 100) / n}
                  x2={((i + 0.5) * 100) / n}
                  y1={100 - pct(prev)}
                  y2={100 - pct(v)}
                  stroke="currentColor"
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                />
              ) : null;
            })}
          </svg>
        )}
        {values.map((v, i) => (
          <button
            key={i}
            aria-label={label(i) + " " + money(v)}
            aria-pressed={hover === i}
            onPointerEnter={() => point(i)}
            onClick={() => point(i)}
            onFocus={() => point(i)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const t =
                  e.key === "ArrowRight"
                    ? e.currentTarget.nextElementSibling
                    : e.currentTarget.previousElementSibling;
                if (t instanceof HTMLButtonElement) t.focus();
              }
            }}
          >
            {v === null ? (
              "—"
            ) : vol ? (
              <i style={{ height: v ? pct(v) + "%" : "1px" }} />
            ) : (
              <b style={{ bottom: pct(v) + "%" }} />
            )}
          </button>
        ))}
      </div>
      <div className="poolAxis">
        <small>{stamp(start)}</small>
        <small>
          {vol || !valid.length ? "UTC" : money(min) + " – " + money(max)}
        </small>
        <small>{stamp(end)}</small>
      </div>
      <div className="poolNote">
        Qwap · {tr("Pool-wide estimates")}
        {vol
          ? " · " + tr("Gross fees") + " ≈ " + money(total * 0.003)
          : " · " + tr("Reserve snapshots")}
        {end - start < days * 86400000 - 1000
          ? " · " + tr("Partial history")
          : ""}
      </div>
    </>
  );
}
