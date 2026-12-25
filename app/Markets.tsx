import { useBackdrop } from "./useBackdrop";
import { display as localized } from "./Activity";
import { prepare, report } from "./report";
import { useState, useRef, useEffect } from "react";
import { ArrowDownUp, ChevronDown, X } from "lucide-react";
import { useLanguage } from "./Language";
import QmsMark from "./QmsMark";
import { formatUnits, parseUnits } from "ethers";
import {
  walletFunds,
  maximum,
  preview,
  reserves,
  assets,
  tokens,
  plan,
  router,
  poolFor,
  decimals,
} from "./qwap";
import { lookupMarket, type Tx, demo, request, check, explorer, short } from "./payments";
import { Layers } from "lucide-react";
export function TokenIcon({ symbol }: { symbol: string }) {
  return (
    <img
      src={
        demo
          ? (globalThis as any).simIcons[symbol]
          : "/tokens/" + symbol + ".png"
      }
      alt=""
      width="22"
      height="22"
    />
  );
}
export default function Markets({
  account,
  connect,
  record,
  hidden,
  connecting,
  blocked,
  stop,
  refresh,
}: {
  account: string;
  connect: () => void;
  hidden: boolean;
  record: (tx: Tx) => void;
  connecting: boolean;
  blocked: boolean;
  stop: () => void;
  refresh: (completed: boolean, hash: string) => void;
}) {
  const { tr, lang } = useLanguage(),
    ref = useRef<HTMLDialogElement>(null);
  const [bps, setBps] = useState(50);
  const [picker, pick] = useState(-1);
  const [pool, setPool] = useState(false),
    [pair, setPair] = useState(["tQMS", "USDT"]),
    [values, setValues] = useState(["", ""]);

  const [quote, setQuote] = useState<Awaited<ReturnType<typeof plan>>>(),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [pending, track] = useState(""),
    [accept, agree] = useState(false);
  const lock = useRef(false);
  const [signing, sign] = useState(false);
  const [approvalStep, setApprovalStep] = useState(false);
  const [denied, deny] = useState(false);
  const [retry, recheck] = useState(0);
  const [notFound, markMissing] = useState("");
  const [checking, setChecking] = useState(false);
  const receiptKey = "qs-market-pending-" + account;
  useEffect(() => {
    if (demo || !account) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(receiptKey) || "null");
      if (saved && /^0x[0-9a-f]{64}$/i.test(saved.hash)) {
        track(saved.hash);
        setApprovalStep(!!saved.approval);
        say("Pending");
      }
    } catch {}
  }, [account, receiptKey]);
  useEffect(() => {
    if (!pending || blocked || !account) return;
    let live = true,
      timer: number | undefined;
    let attempts = 0;
    async function poll() {
      attempts++;
      setChecking(true);
      try {
        await check(account);
        let result = await request("eth_getTransactionReceipt", [pending]).catch((e) => {
          if (demo || Number(e?.code) === 4100) throw e;
          return null;
        });
        if (!live) return;
        if (!result && !demo && (attempts >= 3 || retry)) {
          const lookup = await lookupMarket(pending, account);
          if (!live) return;
          result = lookup.receipt;
          markMissing(lookup.missing ? pending : "");
          say(lookup.missing ? "Transaction not found on QMS yet." : "Pending");
        }
        if (!live) return;
        if (
          result?.transactionHash?.toLowerCase() === pending.toLowerCase() &&
          (!result.from || result.from.toLowerCase() === account.toLowerCase()) &&
          ["0x1", "0x0"].includes(result.status)
        ) {
          try {
            if (!demo) sessionStorage.removeItem(receiptKey);
          } catch {}
          track("");
          markMissing("");
          recheck(0);
          const completed = result.status === "0x1" && !approvalStep;
          refresh(completed, pending);
          if (completed) {
            say("");
            ref.current?.close();
          } else {
            say(
              result.status === "0x0"
                ? "Failed"
                : "Approval confirmed. Review the transaction again.",
            );
          }
          return;
        }
      } catch (e: any) {
        if (live && Number(e.code) === 4100) {
          deny(true);
          stop();
          return;
        }
        if (live) {
          markMissing("");
          say("Unable to refresh. Try again.");
        }
      } finally {
        if (live) setChecking(false);
      }
      if (live) timer = window.setTimeout(poll, attempts < 3 ? 3500 : 20000);
    }
    poll();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [pending, blocked, account, approvalStep, receiptKey, retry]);
  const wrapping = !pool && tokens[pair[0]] === tokens[pair[1]],
    target = wrapping ? tokens.WQMS : router;
  const missing = pool && !poolFor(pair[0], pair[1]);

  const [visible, display] = useState(false),
    [funds, update] = useState<Awaited<ReturnType<typeof walletFunds>>>(),
    [ratio, setRatio] = useState<bigint[]>(),
    [estimate, setEstimate] = useState(""),
    [error, failed] = useState(false);
  const resume = useRef(false);
  useEffect(() => {
    if (connecting || !resume.current) return;
    resume.current = false;
    if (account) {
      display(true);
      ref.current?.showModal();
    }
  }, [account, connecting]);
  useEffect(() => {
    if (visible && (quote || pending || msg || denied || signing))
      ref.current?.scrollTo(0, ref.current.scrollHeight);
  }, [quote, pending, msg, denied, visible, signing]);

  const active = visible && !!account && !blocked;
  useEffect(() => {
    let live = true;
    update(undefined);
    setRatio(undefined);
    if (!active) return;
    async function load() {
      try {
        const data = await walletFunds(account, pair);
        if (live) update(data);
        if (pool && !missing) {
          const r = await reserves(pair);
          if (live) setRatio(r);
        }
      } catch {
        if (live) {
          update(undefined);
          setRatio(undefined);
        }
      }
    }
    load();
    const timer = setInterval(load, 20000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [active, account, pair, pool, missing, pending]);
  const amount = values[0];
  useEffect(() => {
    let live = true;
    setEstimate("");
    failed(false);
    if (!active || missing || busy || quote || pending || !/[1-9]/.test(amount))
      return;
    const timer = setTimeout(async () => {
      try {
        const result = await preview(account, pair, amount, pool);
        if (live) setEstimate(result.formatted);
      } catch {
        if (live) failed(true);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [amount, pair, pool, account, active, missing, busy, quote, pending]);
  const backdrop = useBackdrop(() => {
    if (busy) return;
    if (picker >= 0) pick(-1);
    else ref.current?.close();
  });
  const [highAccepted, confirmImpact] = useState(false);
  const impact = quote?.impact ?? 0;
  const unknownImpact = !pool && quote?.impact === null;
  const needsImpactConsent = unknownImpact || impact > 0.1;
  const amounts = [amount, quote?.output ?? estimate];
  const max = funds && !missing ? maximum(pair, funds, pool, ratio) : "";
  function clear() {
    setEstimate("");
    failed(false);

    setQuote(undefined);
    agree(false);
    say("");
  }
  async function action() {
    if (blocked || lock.current) return;
    if (!account) {
      ref.current?.close();
      resume.current = true;
      connect();
      return;
    }
    lock.current = true;
    wait(true);
    say("");
    try {
      if (pending) return;
      if (!quote) {
        const result = await plan(account, pair, values[0], pool, bps);
        confirmImpact(false);
        setQuote(result);
        setValues([values[0], result.output]);
        return;
      }
      if (!accept || (needsImpactConsent && !highAccepted)) return;
      await check(account);
      if (quote.end <= Date.now() / 1000 + 15) throw Error();
      if (!pool && !wrapping && !quote.approval) {
        const fresh = await plan(account, pair, values[0], false, bps);
        if (fresh.approval || fresh.output !== quote.output ||
            fresh.route !== quote.route || fresh.impact !== quote.impact) {
          clear();
          say("Quote changed. Review again.");
          return;
        }
      }
      await request("eth_estimateGas", [quote.tx]);
      const ticket = demo ? undefined : await prepare(quote.tx);
      if (quote.end <= Date.now() / 1000 + 15) throw Error();
      await check(account);
      sign(!demo);
      const hash = await request("eth_sendTransaction", [quote.tx]);
      if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw Error();
      report(ticket, hash);
      if (!quote.approval)
        record({
          hash,
          from: account,
          to: quote.tx.to,
          amount: values[0],
          time: Date.now(),
          status: "Pending",
          fee: "",
          market: {
            kind: pool ? "Liquidity" : "Swap",
            first: pair[0],
            second: pair[1],
            quote: quote.output,
          },
        });
      setApprovalStep(!!quote.approval);
      try {
        if (!demo)
          sessionStorage.setItem(
            receiptKey,
            JSON.stringify({ hash, approval: !!quote.approval }),
          );
      } catch {}
      track(hash);
      say("Pending");
      if (!quote.approval) setValues(["", ""]);
      setQuote(undefined);
      agree(false);
    } catch (e: any) {
      if (+e.code === 4100) {
        deny(true);
        stop();
      }
      setQuote(undefined);
      agree(false);
      setValues([values[0], ""]);
      say(
        +e.code === 4001
          ? "Request cancelled."
          : "Please check the balance, network and amount.",
      );
    } finally {
      sign(false);
      wait(false);
      lock.current = false;
    }
  }
  function reset(p: string[]) {
    update(undefined);
    setRatio(undefined);
    clear();
    pick(-1);
    setPair([...p]);
    setValues(["", ""]);
  }
  function tab(v: boolean) {
    setPool(v);
    reset(pair);
  }
  function open(v: boolean) {
    if (!busy && !pending) tab(v);
    display(true);
    ref.current?.showModal();
  }
  return (
    <div className="markets" data-guest={(!account && !demo) || undefined}>
      <button onClick={() => open(false)}>
        <ArrowDownUp /> {tr("Swap")}
      </button>
      <button onClick={() => open(true)}>
        <Layers /> {tr("Liquidity")}
      </button>
      <dialog
        className="desk"
        onClose={() => {
          pick(-1);
          display(false);
        }}
        onPointerDown={(e) => {
          if (
            e.target !== e.currentTarget &&
            !(e.target as Element).closest(".coinChoice,.coinList")
          )
            pick(-1);
        }}
        onCancel={(e) => {
          if (busy) {
            e.preventDefault();
            return;
          }
          if (picker >= 0) {
            e.preventDefault();
            pick(-1);
          }
        }}
        ref={ref}
        aria-label={pool ? tr("Liquidity") : tr("Swap")}
        {...backdrop}
      >
        <section>
          <div className="line">
            <div className="chainBadge">
              <QmsMark /> {demo ? tr("Simulation") : "QMS Testnet"}
            </div>
            <button
              disabled={busy}
              aria-label={tr("Close")}
              onClick={() => ref.current?.close()}
            >
              <X />
            </button>
          </div>
          <fieldset disabled={busy || !!pending}>
            <div className="tabs">
              <button
                className={!pool ? "active" : ""}
                onClick={() => tab(false)}
              >
                {tr("Swap")}
              </button>
              <button
                className={pool ? "active" : ""}
                onClick={() => tab(true)}
              >
                {tr("Liquidity")}
              </button>
            </div>
            {pair.map((a, i) => (
              <div key={i}>
                {i === 1 && (
                  <button
                    className="reverse"
                    aria-label={tr("Reverse pair")}
                    onClick={() => reset([...pair].reverse())}
                  >
                    <ArrowDownUp />
                  </button>
                )}
                <div className="asset">
                  <small>
                    {pool
                      ? tr("Amount") + " " + (i + 1)
                      : tr(i ? "Receive" : "Send")}
                  </small>
                  <div
                    className={
                      "line assetValue" +
                      (amounts[i].length > 10 ? " extended" : "") +
                      (amounts[i].length > 19 ? " stacked" : "")
                    }
                  >
                    <input
                      style={
                        amounts[i].length > 10
                          ? {
                              fontSize:
                                "clamp(16px, calc((100cqi - " +
                                (amounts[i].length > 19 ? 0 : 139) +
                                "px) / " +
                                amounts[i].length * 0.675 +
                                "), 26px)",
                            }
                          : undefined
                      }
                      aria-label={a + " " + tr("Amount")}
                      inputMode="decimal"
                      placeholder={i ? "—" : "0.00"}
                      readOnly={i === 1}
                      value={amounts[i]}
                      onChange={(e) => {
                        const v = e.target.value.replace(",", ".");
                        if (
                          /^\d{0,18}(\.\d*)?$/.test(v) &&
                          (v.split(".")[1]?.length || 0) <= decimals(a)
                        ) {
                          clear();
                          setValues([v, ""]);
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="coinChoice"
                      aria-label={tr(i ? "To" : "From") + " " + a}
                      aria-expanded={picker === i}
                      onClick={() => pick(picker === i ? -1 : i)}
                    >
                      <TokenIcon symbol={a} />
                      {a}
                      <ChevronDown size={15} />
                    </button>
                  </div>
                  {account && (
                    <div className="assetFunds">
                      <span>
                        {tr("Available balance")} ·{" "}
                        <b>
                          {hidden
                            ? "••••"
                            : funds
                              ? localized(
                                  formatUnits(funds.raw[i], decimals(a)),
                                  lang,
                                )
                              : "—"}{" "}
                          {a}
                        </b>
                      </span>
                      {i === 0 && (
                        <div className="portions">
                          {[25, 50, 75, 100].map((percent) => {
                            const precision = decimals(a);
                            const raw = max
                              ? (parseUnits(max, precision) * BigInt(percent)) /
                                BigInt(100)
                              : BigInt(0);
                            return (
                              <button
                                key={percent}
                                data-percent={percent}
                                type="button"
                                disabled={hidden || !raw}
                                onClick={() => {
                                  clear();
                                  setValues([formatUnits(raw, precision), ""]);
                                }}
                              >
                                {percent === 100
                                  ? "MAX"
                                  : lang === "tr"
                                    ? "%" + percent
                                    : percent + "%"}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  {picker === i && (
                    <div className="coinList">
                      {assets.map((t) => (
                        <button
                          type="button"
                          key={t}
                          aria-pressed={a === t}
                          onClick={() => {
                            if (t === a) pick(-1);
                            else
                              reset(
                                pair.map((x, j) =>
                                  j === i ? t : x === t ? a : x,
                                ),
                              );
                          }}
                        >
                          <TokenIcon symbol={t} />
                          {t}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </fieldset>
          <div className="marketInfo">
            {demo ? (
              <span>{tr("Simulation")}</span>
            ) : (
              <a
                href={explorer + "/address/" + target}
                target="_blank"
                rel="noreferrer"
              >
                {wrapping ? "WQMS" : "Qwap"} ↗ {short(target)}
              </a>
            )}
            {wrapping ? (
              <span>1 : 1</span>
            ) : (
              <span>
                {tr("Slippage")}{" "}
                <select
                  aria-label={tr("Slippage")}
                  value={bps}
                  disabled={busy || !!pending || !!quote}
                  onChange={(e) => setBps(+e.target.value)}
                >
                  {[10, 50, 100].map((n) => (
                    <option value={n} key={n}>
                      {(n / 100).toLocaleString(lang)}%
                    </option>
                  ))}
                </select>
              </span>
            )}
          </div>
          {quote && (
            <>
              <p>
                {tr(quote.approval ? "Approval fee only" : "Network fee")} ≈ {quote.fee} tQMS
                {!hidden && "projection" in quote && quote.projection && (
                  <span className="lpEstimate">
                    <small>{tr("Estimated share after transaction")}</small>
                    <strong>{quote.projection.share.toLocaleString(lang, {
                      style: "percent", maximumSignificantDigits: 5,
                    })}</strong>
                    <span>≈ +{formatUnits(quote.projection.minted, 18)} LP</span>
                  </span>
                )}
                <br />
                {!pool && (
                  <>
                    1 {pair[0]} ≈{" "}
                    {(Number(quote.output) / Number(values[0])).toLocaleString(
                      lang,
                      { maximumSignificantDigits: 7 },
                    )}{" "}
                    {pair[1]}
                    <br />
                    {tr("Price impact")} ·{" "}
                    {quote.impact === null
                      ? "—"
                      : quote.impact.toLocaleString(lang, {
                          style: "percent",
                          maximumFractionDigits: 3,
                        })}
                    <br />
                  </>
                )}
                {quote.route} ·{" "}
                {quote.approval
                  ? tr("Token approval") +
                    " " +
                    (quote.approval === pair[0] ? values[0] : quote.output) +
                    " " +
                    quote.approval + " · Min. " + quote.minimum
                  : "Min. " + quote.minimum}
              </p>
              {(unknownImpact || impact > 0.03) && (
                <p className="impactWarning" role="alert">
                  {unknownImpact
                    ? tr(
                        "Price impact is unavailable. You may receive significantly less.",
                      )
                    : tr(
                        "High price impact. You may receive significantly less.",
                      )}
                </p>
              )}
              {needsImpactConsent && (
                <label className="consent impactConfirm">
                  <input
                    type="checkbox"
                    checked={highAccepted}
                    onChange={(e) => confirmImpact(e.target.checked)}
                  />
                  {unknownImpact
                    ? tr("I accept the risk of an unknown price impact.")
                    : tr("I accept a price impact above 10%.")}
                </label>
              )}
              <label className="consent">
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={accept}
                  onChange={(e) => agree(e.target.checked)}
                />
                {tr("I checked the amounts and contract.")}
              </label>
            </>
          )}
          {pending && !demo && (
            <a
              className="blue"
              href={explorer + "/tx/" + pending}
              target="_blank"
              rel="noreferrer"
            >
              {tr("View on explorer ↗")}
            </a>
          )}
          <p role="status">
            {denied
              ? tr(
                  "Wallet access denied. Transfers paused. Disconnect and stop if you see a security warning.",
                )
              : signing
                ? tr("Waiting for wallet…")
                : missing
                  ? tr("No verified pool on this network.")
                  : tr(msg || (error ? "Unavailable" : ""))}
          </p>
          {pending && !demo && (
            <div className="pendingTools">
              <code>{short(pending)}</code>
              <button className="outline" disabled={checking || blocked}
                onClick={() => recheck((n) => n + 1)}>
                {tr(checking ? "Please wait…" : "Check again")}
              </button>
              {notFound === pending && (
                <>
                  <small>{tr("No reliable confirmation was received. Check your wallet history and the explorer. Do not resend this payment.")}</small>
                  <button className="outline" disabled={checking || blocked} onClick={() => {
                    if (!window.confirm(tr("Stop tracking here? This does not cancel the transaction. Do not send it again."))) return;
                    try { sessionStorage.removeItem(receiptKey); } catch {}
                    markMissing("");
                    recheck(0);
                    track("");
                    setValues(["", ""]);
                    refresh(false, pending);
                    say("Check wallet activity");
                    ref.current?.close();
                  }}>{tr("Stop tracking here")}</button>
                </>
              )}
            </div>
          )}
          {(!pending || demo) && <button
            type="button"
            className="primary"
            onClick={action}
            disabled={
              !!pending ||
              blocked ||
              busy ||
              !!missing ||
              (!pending && !!account && !values[0]) ||
              (!!quote && (!accept || (needsImpactConsent && !highAccepted)))
            }
          >
            {tr(
              busy
                ? "Please wait…"
                : pending
                  ? "Pending"
                  : !account
                    ? "Connect wallet"
                    : quote
                      ? demo
                        ? "Simulate"
                        : "Confirm in wallet"
                      : "Review details",
            )}
          </button>}
        </section>
      </dialog>
    </div>
  );
}
