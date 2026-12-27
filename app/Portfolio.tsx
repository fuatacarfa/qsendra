import {feedback} from "./feedback";
import LpHistory from "./LpHistory";
import Insights from "./Insights";
import { dollars, spotPrices, estimateUSD } from "./valuation";
import { useState, useRef, useEffect } from "react";
import { formatUnits } from "ethers";
import { Eye, EyeOff, RefreshCw } from "lucide-react";
import { useLanguage } from "./Language";
import { TokenIcon } from "./Markets";
import { display } from "./Activity";
import {
  assets,
  pools,
  decimals,
  position,
  withdrawal,
  tokens,
  read,
  router,
  type Position,
} from "./qwap";
import {
  check,
  request,
  demo,
  explorer,
  internal,
  injected,
  type Tx,
} from "./payments";
import { guard, pause } from "./network";
import { prepare, report } from "./report";

// Reuse only unfinished reads when changing tabs. Never share a signing request.
function fetchSnapshot(account: string) {
  // Token balances are independent of pool data and require no gas quotes.
  const funds = Promise.allSettled(
    assets.map(async (s) =>
      s === "tQMS"
        ? BigInt(await request("eth_getBalance", [account, "latest"]))
        : BigInt((await read(tokens[s], "balanceOf", [account]))[0]),
    ),
  );
  const poolsRead = Promise.allSettled(
    Object.keys(pools).map(async (k) => {
      const p = await position(account, k);
      if (p.balance > p.total) throw Error();
      return p;
    }),
  );
  return { funds, poolsRead };
}
let reading:
  | {
      account: string;
      lastMarket: string;
      wallet: unknown;
      result: ReturnType<typeof fetchSnapshot>;
    }
  | undefined;
function portfolioReads(account: string, lastMarket: string) {
  const wallet = internal ?? injected();
  if (
    !demo &&
    reading &&
    reading.account === account &&
    reading.lastMarket === lastMarket &&
    reading.wallet === wallet
  )
    return reading.result;
  const result = fetchSnapshot(account);
  if (!demo) {
    reading = { account, lastMarket, wallet, result };
    void Promise.all([result.funds, result.poolsRead]).finally(() => {
      if (reading?.result === result) reading = undefined;
    });
  }
  return result;
}
export default function Portfolio({
  networkWarning,
  account,
  lastMarket,
  hidden,
  toggle,
  blocked,
  record,
  rows,
  stop,
  done,
}: {
  networkWarning: string;
  account: string;
  lastMarket: string;
  hidden: boolean;
  toggle: () => void;
  blocked: boolean;
  record: (t: Tx) => void;
  rows: Tx[];
  stop: () => void;
  done: (hash: string) => void;
}) {
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [expanded, expand] = useState("");
  const [usd, setUsd] = useState<number | null>(null);
  const panel = useRef<HTMLElement>(null);
  const { lang, tr } = useLanguage();
  const [updated, stamp] = useState(0),
    [loading, load] = useState(true),
    [partial, markPartial] = useState(false);
  const [balances, setBalances] = useState<(bigint | undefined)[]>([]),
    [positions, setPositions] = useState<Position[]>([]),
    [busy, setBusy] = useState(false),
    [message, msg] = useState(""),
    [pending, track] = useState("");
  const [bps, setBps] = useState(50);
  const [percent, setPercent] = useState(50);
  const [review, set] = useState<{
    p: Position;
    n: bigint;
    q: Awaited<ReturnType<typeof withdrawal>>;
  }>();
  const fmt = (n: bigint, s: string) =>
    hidden ? "••••" : display(formatUnits(n, decimals(s)), lang);
  function error(e: any) {
    if (e.code === 4100) stop();
    msg(
      e.message === pause
        ? pause
        : e.code === 4001
          ? "Cancelled"
          : feedback(e,"Unable to refresh. Try again."),
    );
  }
  useEffect(() => {
    if (!blocked && !pending && !busy && !review) void open();
  }, [account, blocked, lastMarket]);
  async function open() {
    if (blocked) return;
    set(undefined);
    setBusy(true);
    msg("");
    load(true);
    expand("");
    try {
      await check(account);
      if (!panel.current) return;
      const { funds, poolsRead } = portfolioReads(account, lastMarket);
      const coins = await funds;
      if (!panel.current) return;
      const raw = coins.map((r) =>
        r.status === "fulfilled" ? r.value : undefined,
      );
      if (!updated) {
        await check(account);
        if (!panel.current) return;
        setBalances(raw);
      }
      const data = await poolsRead;
      if (!panel.current) return;
      await check(account);
      if (!panel.current) return;
      const failures = [...coins, ...data].filter(
        (r) => r.status === "rejected",
      );
      if (failures.some((f) => Number(f.reason?.code) === 4100)) {
        stop();
        return;
      }
      const valid = data.flatMap((r) =>
        r.status === "fulfilled" ? [r.value] : [],
      );
      const incomplete = failures.length > 0;
      markPartial(incomplete);
      if (incomplete && updated) return;
      setBalances(raw);
      setPrices(spotPrices(valid));
      setPositions(valid.filter((r) => r.balance > BigInt(0)));
      if (!incomplete) {
        setUsd(estimateUSD(raw as bigint[], valid));
        stamp(Date.now());
      }
    } catch (e) {
      if (panel.current) {
        markPartial(true);
        if (Number((e as any)?.code) === 4100) stop();
      }
    } finally {
      if (panel.current) {
        load(false);
        setBusy(false);
      }
    }
  }
  useEffect(() => {
    if (review) panel.current?.scrollIntoView({ block: "start" });
  }, [review]);
  async function preview(p: Position, percent: number) {
    setBusy(true);
    setApprovedLP(false);
    msg("");
    try {
      const n = (p.balance * BigInt(percent)) / BigInt(100);
      set({ p, n, q: await withdrawal(account, p.pair.join("-"), n, bps) });
    } catch (e) {
      error(e);
    } finally {
      setBusy(false);
    }
  }
  const deadline = useRef(0);
  const signing = useRef(false);
  const [approvedLP, setApprovedLP] = useState(false);
  const [prompting, prompt] = useState(false);
  type Quote = Awaited<ReturnType<typeof withdrawal>>;
  const unchanged = (a: Quote, b: Quote) =>
    a.remaining === b.remaining &&
    a.outputs.every(
      (v, i) => v === b.outputs[i] && a.limits[i] === b.limits[i],
    );

  const next = useRef<typeof review>(undefined);
  const safety = useRef(false);
  safety.current = !blocked && !hidden && !networkWarning;
  const canPrompt = () =>
    safety.current &&
    !!panel.current?.isConnected &&
    !document.hidden &&
    !document.querySelector("dialog[open]") &&
    Date.now() < deadline.current;
  async function confirm(automatic = false) {
    if (!review || signing.current || busy || blocked || hidden || pending)
      return;
    const { p, n } = review;
    let { q } = review;
    if (
      rows.some(
        (t) =>
          t.status === "Pending" &&
          t.market?.kind === "Remove liquidity" &&
          t.market.first === p.pair[0] &&
          t.market.second === p.pair[1],
      )
    ) {
      msg(
        "An identical transfer is pending. Check Activity before sending again.",
      );
      return;
    }
    signing.current = true;
    setBusy(true);
    msg("");
    try {
      if (!automatic) {
        await check(account);
        const fresh = await withdrawal(account, p.pair.join("-"), n, q.bps);
        if (fresh.remaining !== q.remaining) {
          await open();
          msg("The LP balance changed. Review your position again.");
          return;
        }
        if (
          fresh.approval !== q.approval ||
          !unchanged(q, fresh) ||
          q.end < Date.now() / 1000 + 20
        ) {
          set({ p, n, q: fresh });
          setApprovedLP(!fresh.approval);
          msg("Quote changed. Review again.");
          return;
        }
        q = fresh;
      }
      const ticket = demo ? undefined : await prepare(q.tx);
      await check(account);
      await request("eth_estimateGas", [q.tx]);
      if (q.end < Date.now() / 1000 + 20) throw Error();
      await guard();
      await check(account);
      if (
        !panel.current?.isConnected ||
        (!demo && !safety.current) ||
        q.end < Date.now() / 1000 + 20
      )
        throw Error();
      if (
        automatic &&
        (!canPrompt() ||
          q.approval ||
          q.tx.to !== router ||
          q.tx.from !== account)
      )
        return;
      prompt(true);
      const hash = await request("eth_sendTransaction", [q.tx]);
      if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw Error();
      if (demo || q.approval) track(hash);
      if (q.approval) {
        deadline.current = Date.now() + 120000;
        msg("Waiting for network confirmation");
      } else set(undefined);
      report(ticket, hash);
      if (!demo || !q.approval)
        record({
          approval: !!q.approval,
          data: q.tx.data,
          value: q.tx.value,
          expires: q.approval ? undefined : q.end,
          hash,
          from: account,
          to: q.tx.to,
          amount: formatUnits(q.outputs[0], decimals(p.pair[0])),
          time: Date.now(),
          status: "Pending",
          fee: "",
          market: {
            kind: "Remove liquidity",
            first: p.pair[0],
            second: p.pair[1],
            quote: formatUnits(q.outputs[1], decimals(p.pair[1])),
          },
        });
      if (demo) await poll(hash, q.approval);
    } catch (e: any) {
      if (+e.code === 4001 && !q.approval)
        msg("Withdrawal cancelled. Your LP permission may still be active.");
      else error(e);
    } finally {
      signing.current = false;
      prompt(false);
      setBusy(false);
    }
  }
  const receipt = rows.find(
    (t) => t.hash === pending || t.previous === pending,
  );
  async function continueWithdrawal(automatic: boolean) {
    if (!review?.q.approval) return;
    const { p, n, q } = review;
    await check(account);
    await guard();
    const fresh = await withdrawal(account, p.pair.join("-"), n, q.bps);
    if (!panel.current?.isConnected) return;
    if (fresh.approval) throw Error();
    if (q.remaining !== fresh.remaining) {
      await open();
      msg("The LP balance changed. Review your position again.");
      return;
    }
    const same = unchanged(q, fresh);
    setApprovedLP(true);
    const updated = { p, n, q: fresh };
    if (automatic && same && canPrompt()) next.current = updated;
    set(updated);
    msg(
      same
        ? "Approval confirmed. Review the transaction again."
        : "Quote changed. Review again.",
    );
  }
  const processing = useRef("");
  useEffect(() => {
    if (demo || !pending || !receipt || processing.current === pending || busy)
      return;
    if (receipt.status === "Pending" && !receipt.archived) return;
    processing.current = pending;
    if (
      receipt.status !== "Confirmed" ||
      !receipt.approval ||
      receipt.cancelled ||
      receipt.archived ||
      receipt.from !== account ||
      receipt.to !== review?.p.id ||
      receipt.data !== review.q.tx.data
    ) {
      track("");
      set(undefined);
      msg(
        receipt.cancelled
          ? "Cancelled"
          : receipt.archived
            ? "Activity"
            : "Failed",
      );
      return;
    }
    setBusy(true);
    continueWithdrawal(receipt.hash === pending)
      .catch((e) => {
        set(undefined);
        error(e);
      })
      .finally(() => {
        track("");
        setBusy(false);
      });
  }, [pending, receipt, busy]);
  useEffect(() => {
    if (!review || busy || pending || next.current !== review) return;
    next.current = undefined;
    if (canPrompt()) void confirm(true);
  }, [review, busy, pending]);
  const approval = useRef(false);
  async function poll(hash: string, isApproval: boolean) {
    approval.current = isApproval;
    setBusy(true);
    msg("Pending");
    try {
      for (let i = 0; i < 20 && panel.current; i++) {
        await check(account);
        const r = await request("eth_getTransactionReceipt", [hash]);
        if (
          r?.transactionHash?.toLowerCase() === hash.toLowerCase() &&
          ["0x0", "0x1"].includes(r.status)
        ) {
          track("");
          if (r.status === "0x0") msg("Failed");
          else if (isApproval) await continueWithdrawal(false);
          else {
            await open();
            done(hash);
          }
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    } catch (e) {
      error(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      ref={panel}
      className={"assetSheet" + (review ? " reviewing" : "")}
    >
      <section>
        <h2>
          {tr(review ? "Remove liquidity" : "Portfolio")}
          {!review && (
            <span className="flex">
              <button
                aria-label={tr("Available balance")}
                onClick={() => {
                  toggle();
                  if (message === "Show balances to review a withdrawal.")
                    msg("");
                }}
              >
                {hidden ? <EyeOff /> : <Eye />}
              </button>
              <button
                aria-label={tr("Refresh")}
                onClick={open}
                disabled={busy || blocked || !!pending}
              >
                <RefreshCw />
              </button>
            </span>
          )}
        </h2>
        {!review ? (
          <>
            <div className="portfolioUSD">
              <span>{tr("Estimated total")}</span>
              <div className="portfolioAmount">
                <strong>
                  {hidden ? (
                    "••••"
                  ) : usd != null ? (
                    dollars(usd, lang)
                  ) : (
                    <small>
                      {tr(loading ? "Loading balances…" : "Unavailable")}
                    </small>
                  )}
                </strong>
                <span>USD</span>
              </div>
              <small>
                <b>{demo ? tr("Simulation") : "QMS Testnet"}</b>
                {tr("Including liquidity positions")}
              </small>
            </div>
            <Insights
              {...{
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
              }}
            />
            {partial && (
              <div className="portfolioWarning" role="alert">
                {tr("Unable to refresh. Try again.")}{" "}
                {updated > 0 && (
                  <span>
                    {tr("Last successful update")} ·{" "}
                    {new Date(updated).toLocaleTimeString(lang,{timeZone:"UTC"})} UTC
                  </span>
                )}
              </div>
            )}
            <div className="portfolioList">
              {assets.map((s, i) => (
                <div className="assetLine" key={s}>
                  <TokenIcon symbol={s} />
                  <span>{s}{["WETH","WBTC","WQMS"].includes(s)&&<small className="swapOnly">{tr("Swap only")}</small>}</span>
                  <b>
                    {balances[i] != null
                      ? fmt(balances[i], s)
                      : loading
                        ? "…"
                        : tr("Unavailable")}
                  </b>
                  <small className="coinUSD">
                    {hidden
                      ? "••••"
                      : balances[i] == null
                        ? ""
                        : dollars(
                            balances[i] === BigInt(0)
                              ? 0
                              : Number(formatUnits(balances[i], decimals(s))) *
                                  prices[s],
                            lang,
                          )}
                  </small>
                </div>
              ))}
            </div>
            {positions.length > 0 && (
              <>
                <h3>{tr("My positions")}</h3>
                <div className="positionList">
                  {positions.map((p) => (
                    <article key={p.id}>
                      <div className="lpSummary">
                        <div className="lpPair">
                          <strong>{p.pair.join(" / ")}</strong>
                          <small>
                            {tr("Pool share")} ·{" "}
                            {hidden
                              ? "••••"
                              : (
                                  Number(p.balance) / Number(p.total)
                                ).toLocaleString(lang, {
                                  style: "percent",
                                  maximumSignificantDigits: 5,
                                })}
                          </small>
                        </div>
                        <div className="lpUnits">
                          <small>LP</small>
                          {!hidden && (
                            <small>
                              ≈{" "}
                              {dollars(
                                p.pair.reduce(
                                  (sum, s, i) =>
                                    sum +
                                    Number(
                                      formatUnits(
                                        (p.ratio[i] * p.balance) / p.total,
                                        decimals(s),
                                      ),
                                    ) *
                                      prices[s],
                                  0,
                                ),
                                lang,
                              )}
                            </small>
                          )}
                          <span>{fmt(p.balance, "tQMS")}</span>
                        </div>
                        {p.pair.map((s, i) => (
                          <div className="lpUnits" key={s}>
                            <small>{s}</small>
                            <span>
                              {fmt((p.ratio[i] * p.balance) / p.total, s)}
                            </span>
                          </div>
                        ))}
                        <button
                          className="removeLP"
                          disabled={busy || blocked || !!pending || partial}
                          aria-expanded={!hidden && expanded === p.id}
                          onClick={() => {
                            if (hidden) {
                              msg("Show balances to review a withdrawal.");
                              return;
                            }
                            msg("");
                            setPercent(50);
                            setBps(50);
                            expand(!hidden && expanded === p.id ? "" : p.id);
                          }}
                        >
                          {tr("Remove liquidity")}
                        </button>
                      </div>
                      {!hidden && !partial && expanded !== p.id && (
                        <LpHistory key={updated} {...{ p, account, prices }} />
                      )}
                      {!hidden && expanded === p.id && (
                        <>
                          <div className="lpSettings">
                            <label>
                              {tr("Slippage")}
                              <select
                                value={bps}
                                disabled={busy || !!pending || blocked}
                                onChange={(e) => setBps(Number(e.target.value))}
                              >
                                {[10, 50, 100].map((v) => (
                                  <option key={v} value={v}>
                                    {(v / 100).toLocaleString(lang)}%
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              {tr("Withdrawal amount")} · {percent}%
                              <input
                                type="range"
                                min="1"
                                max="100"
                                value={percent}
                                disabled={busy || blocked || !!pending}
                                onChange={(e) =>
                                  setPercent(Number(e.target.value))
                                }
                              />
                            </label>
                            <div className="assetChoices">
                              {[25, 50, 75, 100].map((x) => (
                                <button
                                  key={x}
                                  disabled={busy || blocked || !!pending}
                                  aria-pressed={percent === x}
                                  onClick={() => setPercent(x)}
                                >
                                  {x === 100 ? tr("MAX") : x + "%"}
                                </button>
                              ))}
                            </div>
                            <button
                              className="outline"
                              disabled={busy || blocked || !!pending}
                              onClick={() => preview(p, percent)}
                            >
                              {tr("Review details")} · {percent}%
                            </button>
                          </div>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className="lpHeading">
              <b>{review.p.pair.join(" / ")}</b>
              <b>{percent}%</b>
              <span>{fmt(review.n, "tQMS")} LP</span>
            </div>
            {approvedLP && !review.q.approval && (
              <div className="approvalSteps">
                <b>✓ {tr("Token approval")} · LP</b>
                {tr("LP approved. No liquidity has been withdrawn yet.")}
              </div>
            )}
            <div className="withdrawOutputs">
              <small>{tr("You receive")}</small>
              {review.p.pair.map((s, i) => (
                <article className="qsBadge" key={s}>
                  <b>
                    {fmt(review.q.outputs[i], s)} {s}
                  </b>
                  <small>
                    {tr("Min.")} {fmt(review.q.limits[i], s)} {s}
                  </small>
                </article>
              ))}
            </div>
            <div className="lpEstimate">
              <small>{tr("Estimated share after transaction")}</small>
              <strong>
                {hidden
                  ? "••••"
                  : review.q.share.toLocaleString(lang, {
                      style: "percent",
                      maximumSignificantDigits: 5,
                    })}
              </strong>
              <span>
                {tr("Remaining LP")} · {fmt(review.q.remaining, "tQMS")}
              </span>
            </div>
            <p>
              Qwap · {tr("Slippage")}{" "}
              {(review.q.bps / 100).toLocaleString(lang)}%
            </p>
            <small className="lpRouter">
              {tr("Qwap contract")}
              <code>{router}</code>
            </small>
            <p>
              {tr(review.q.approval ? "Approval fee only" : "Network fee")} ≈{" "}
              {review.q.fee === "—" ? "—" : display(review.q.fee, lang)} tQMS
            </p>
            {review.q.approval && (
              <div className="approvalSteps">
                <b>1 · {tr("Token approval")} · LP</b>
                {tr(
                  demo
                    ? "Approval only. Confirm the transaction separately."
                    : "Approve LP access first. If amounts stay the same, your wallet will then ask you to sign the withdrawal.",
                )}
                <b>2 · {tr("Remove liquidity")}</b>
              </div>
            )}
            <button
              className="primary"
              disabled={
                busy ||
                blocked ||
                hidden ||
                !!pending ||
                (!demo && !!networkWarning)
              }
              onClick={() => confirm()}
            >
              {pending
                ? tr("Pending")
                : review.q.approval
                  ? tr("Token approval") + " · LP"
                  : tr("Confirm in wallet")}
            </button>
            <button
              className="portfolioBack"
              onClick={() => {
                deadline.current = 0;
                next.current = undefined;
                track("");
                set(undefined);
                msg("");
              }}
              disabled={busy}
            >
              {tr("Back")}
            </button>
          </>
        )}
        {!demo && (review || expanded) && networkWarning && (
          <p role="alert">{networkWarning}</p>
        )}
        <p role="status">
          {prompting && !demo
            ? tr("Waiting for wallet…")
            : message
              ? tr(message)
              : busy
                ? "…"
                : ""}
        </p>
        {pending && (
          <>
            {!demo && (
              <a
                href={explorer + "/tx/" + pending}
                target="_blank"
                rel="noreferrer"
              >
                {tr("View on explorer")}
              </a>
            )}
            {demo && (
              <button
                disabled={busy}
                onClick={() => poll(pending, approval.current)}
              >
                {tr("Refresh")}
              </button>
            )}
          </>
        )}
      </section>
    </section>
  );
}
