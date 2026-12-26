import { useState } from "react";
import { useLanguage } from "./Language";
import { pools, type Position } from "./qwap";
import { comparePool } from "./poolHistory";
import LpHistory from "./LpHistory";
export default function PoolComparison({
  period,
  positions,
  account,
  initial,
}: {
  period: number;
  positions: Position[];
  account?: string;
  initial?: string;
}) {
  const { tr, lang } = useLanguage();
  const [id, choose] = useState(
    initial || positions[0]?.id || pools["USDT-tQMS"],
  );
  const [result, show] = useState<Awaited<
    ReturnType<typeof comparePool>
  > | null>();
  const [monthly, setMonthly] = useState<number | null>(null);
  const [busy, wait] = useState(false);
  const fmt = (n: number) =>
    n.toLocaleString(lang, {
      style: "percent",
      maximumFractionDigits: 5,
      signDisplay: "exceptZero",
    });
  const pair = Object.keys(pools)
    .find((k) => pools[k] === id)!
    .split("-");
  return (
    <details className="poolBenchmark">
      <summary>{tr("Pool comparison")}</summary>
      <small>{tr("Pool model only. Excludes your deposits and gas.")}</small>
      <div className="insRow">
        {initial ? (
          <b>{pair.join(" / ")}</b>
        ) : (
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
        )}
        <button
          disabled={busy}
          onClick={async () => {
            wait(true);
            setMonthly(null);
            show(undefined);
            try {
              const data = await comparePool(id, period);
              show(data);
              if (period === 7) {
                const month = await comparePool(id, 30).catch(() => null);
                if (month?.days === 30 && month.rates)
                  setMonthly(month.rates.apy);
              }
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
              <small>
                {result.days} {tr("days")}
                {result.days !== period && (
                  <>
                    {" "}
                    · {period} {tr("days")} — {tr("Unavailable")}
                  </>
                )}
              </small>
              {monthly !== null && (
                <div className="insRow">
                  30 {tr("days")} · APY<b>{fmt(monthly)}</b>
                </div>
              )}
              {result.rates && (
                <>
                  <div className="insRow">
                    <span>APR / APY</span>
                    <b>
                      {fmt(result.rates.apr)} / {fmt(result.rates.apy)}
                    </b>
                  </div>
                  <div className="insRow">
                    {tr("Estimated LP growth")}
                    <b>{fmt(result.rates.growth)}</b>
                  </div>
                  <small>
                    {tr(
                      "Annualized estimate. Direct transfers may affect returns.",
                    )}
                  </small>
                </>
              )}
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
      {account && !positions.some((p) => p.id === id) && (
        <LpHistory
          key={account + id}
          account={account}
          prices={{}}
          p={{
            id,
            pair,
            balance: BigInt(0),
            total: BigInt(0),
            ratio: [BigInt(0), BigInt(0)],
          }}
        />
      )}
    </details>
  );
}
