import { useState, useEffect } from "react";
import { head, health } from "../network";
import { useLanguage } from "../Language";
export default function Trends({
  daily,
  previous,
  now,
}: {
  daily: number[];
  previous?: number[];
  now: number;
}) {
  const { tr, lang } = useLanguage(),
    [samples, set] = useState<{ at: number; state: string }[]>([]);
  useEffect(() => {
    let live = true;
    async function sample() {
      const state = await head()
        .then((b) => health(b.time))
        .catch(() => "Unknown");
      if (live) set((old) => [...old.slice(-11), { at: Date.now(), state }]);
    }
    void sample();
    const id = setInterval(sample, 30000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0),
    fmt = (n: number) => new Date(n).toLocaleTimeString(lang,{timeZone:"UTC"})+" UTC";
  return (
    <div className="qsBadge">
      <strong>
        {tr("Last successful update")} · {new Date(now).toLocaleString(lang,{timeZone:"UTC"})} UTC
      </strong>
      <div className="trendRow">
        {[1, 7, 30]
          .filter((n) => n <= daily.length)
          .map((n) => {
            const all = [...(previous || []), ...daily];
            return (
              <div key={n}>
                {new Intl.NumberFormat(lang, {
                  style: "unit",
                  unit: "day",
                  unitDisplay: "long",
                }).format(n)}{" "}
                · UTC
                <br />
                <b>
                  {all.length >= 2 * n ? sum(all.slice(-2 * n, -n)) : "—"} →{" "}
                  {sum(all.slice(-n))}
                </b>
              </div>
            );
          })}
      </div>
      <small>{tr("Previous period → current period")}</small>
      <details>
        <summary>
          QMS Testnet · {tr(samples.at(-1)?.state || "Unknown")} ·{" "}
          {tr("This session")}
        </summary>
        {samples.map((s) => (
          <div key={s.at}>
            {fmt(s.at)} · {tr(s.state)}
          </div>
        ))}
      </details>
    </div>
  );
}
