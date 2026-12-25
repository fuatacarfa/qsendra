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
          : "Unable to refresh. Try again.",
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
  async function confirm() {
    if (!review || busy || blocked || hidden || pending) return;
    const { p, q } = review;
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
    setBusy(true);
    msg("");
    try {
      const ticket = demo ? undefined : await prepare(q.tx);
      await check(account);
      await request("eth_estimateGas", [q.tx]);
      if (q.end < Date.now() / 1000 + 20) throw Error();
      await guard();
      await check(account);
      const hash = await request("eth_sendTransaction", [q.tx]);
      if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw Error();
      if (demo) track(hash);
      set(undefined);
      if (!demo && q.approval) msg("Pending");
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
    } catch (e) {
      set(undefined);
      error(e);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (demo || message !== "Pending" || !expanded) return;
    const pos = positions.find((p) => p.id === expanded);
    const latest = rows.find(
      (t) =>
        t.market?.kind === "Remove liquidity" &&
        t.market.first === pos?.pair[0] &&
        t.market.second === pos?.pair[1],
    );
    if (latest?.status === "Confirmed" && latest.approval)
      msg("Approval confirmed. Review the transaction again.");
    if (latest?.status === "Failed") msg("Failed");
  }, [rows, expanded, message, positions]);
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
          else if (isApproval)
            msg("Approval confirmed. Review the transaction again.");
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
            {partial && (
              <div className="portfolioWarning" role="alert">
                {tr("Unable to refresh. Try again.")}{" "}
                {updated > 0 && (
                  <span>
                    {tr("Last successful update")} ·{" "}
                    {new Date(updated).toLocaleTimeString(lang)}
                  </span>
                )}
              </div>
            )}
            <h3>{tr("My positions")}</h3>
            <div className="positionList">
              {!positions.length && !busy && !partial && !message && (
                <small>{tr("No positions available to withdraw.")}</small>
              )}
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
                            onChange={(e) => setPercent(Number(e.target.value))}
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
            <div className="portfolioList">
              {assets.map((s, i) => (
                <div className="assetLine" key={s}>
                  <TokenIcon symbol={s} />
                  {s}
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
          </>
        ) : (
          <>
            <b>
              {percent}% · {review.p.pair.join(" / ")} · {fmt(review.n, "tQMS")}{" "}
              LP
            </b>
            {review.p.pair.map((s, i) => (
              <article className="qsBadge" key={s}>
                {fmt(review.q.outputs[i], s)} {s}
                <br />
                <small>
                  {tr("Min.")} {fmt(review.q.limits[i], s)} {s}
                </small>
              </article>
            ))}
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
            <small>{router}</small>
            <p>
              {tr(review.q.approval ? "Approval fee only" : "Network fee")} ≈{" "}
              {review.q.fee} tQMS
            </p>
            <button
              className="primary"
              disabled={
                busy || blocked || hidden || (!demo && !!networkWarning)
              }
              onClick={confirm}
            >
              {review.q.approval
                ? tr("Token approval") + " · LP"
                : tr("Confirm in wallet")}
            </button>
            <button
              className="portfolioBack"
              onClick={() => set(undefined)}
              disabled={busy}
            >
              {tr("Back")}
            </button>
          </>
        )}
        {!demo && (review || expanded) && networkWarning && (
          <p role="alert">{networkWarning}</p>
        )}
        <p role="status">{message ? tr(message) : busy ? "…" : ""}</p>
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
            <button
              disabled={busy}
              onClick={() => poll(pending, approval.current)}
            >
              {tr("Refresh")}
            </button>
          </>
        )}
      </section>
    </section>
  );
}
