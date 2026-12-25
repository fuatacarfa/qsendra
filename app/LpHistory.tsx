import { useEffect, useState, useRef } from "react";
import { useLanguage } from "./Language";
import { personal } from "./lpLedger";
import { demo, explorer } from "./payments";
import type { Position } from "./qwap";

export default function LpHistory({
  p,
  account,
  prices,
}: {
  p: Position;
  account: string;
  prices: Record<string, number>;
}) {
  const { tr, lang } = useLanguage();
  const active = useRef<AbortController | null>(null);
  const [result, set] = useState<Awaited<ReturnType<typeof personal>> | null>();
  const [loading, wait] = useState(false);
  useEffect(() => () => active.current?.abort(), []);
  async function load() {
    if (active.current || result) return;
    const c = new AbortController();
    active.current = c;
    wait(true);
    try {
      const data = await personal(account, p, prices, c.signal);
      if (!c.signal.aborted) set(data);
    } catch {
      if (!c.signal.aborted) set(null);
    } finally {
      if (active.current === c) {
        active.current = null;
        wait(false);
      }
    }
  }
  const usd = (n: number) =>
    n.toLocaleString(lang, {
      style: "currency",
      currency: "USD",
      maximumSignificantDigits: 5,
      minimumSignificantDigits: 3,
    });
  return (
    <details
      className="lpHistory"
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
        else {
          active.current?.abort();
          active.current = null;
          wait(false);
        }
      }}
    >
      <summary>
        {tr(p.balance ? "LP history & P/L" : "Closed position history")}
      </summary>
      {loading && <small role="status">{tr("Please wait…")}</small>}
      {result === null && (
        <small role="status">
          {tr("Could not verify the full cost basis.")}
        </small>
      )}
      {result && (
        <>
          <div className="insRow">
            {tr("Remaining cost")}
            <b>{usd(result.basis)}</b>
          </div>
          <div className="insRow">
            {tr("Realized P/L")}
            <b>{usd(result.realized)}</b>
          </div>
          <div className="insRow">
            {tr("Unrealized P/L")}
            <b>{usd(result.unrealized)}</b>
          </div>
          <small>
            {demo ? tr("Simulation") : "QMS Testnet"} ·{" "}
            {tr("Estimated USD · Average cost · Gas excluded")}
          </small>
          {result.model && (
            <>
              <div className="insRow">
                {tr("Estimated fee effect")}
                <b>{usd(result.model.fees)}</b>
              </div>
              <div className="insRow">
                {tr("Impermanent loss (excl. fees)")}
                <b>
                  {result.model.il.toLocaleString(lang, {
                    style: "percent",
                    maximumFractionDigits: 4,
                  })}
                </b>
              </div>
              <small>
                {tr("Open share only. Direct transfers can affect estimates.")}
              </small>
            </>
          )}
          <div className="lpRecords">
            {[...result.moves].reverse().map((m) => (
              <div key={m.hash}>
                <div className="insRow">
                  {demo ? (
                    tr(m.add ? "Add liquidity" : "Remove liquidity")
                  ) : (
                    <a
                      href={explorer + "/tx/" + m.hash}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {tr(m.add ? "Add liquidity" : "Remove liquidity")} ↗
                    </a>
                  )}
                  <b>{usd(m.usd)}</b>
                </div>
                <small>
                  {new Date(m.time).toLocaleDateString(lang)} ·{" "}
                  {m.amounts
                    .map(
                      (n, i) =>
                        Number(n).toLocaleString(lang, {
                          maximumSignificantDigits: 6,
                        }) +
                        " " +
                        p.pair[i],
                    )
                    .join(" + ")}
                </small>
              </div>
            ))}
          </div>
        </>
      )}
    </details>
  );
}
