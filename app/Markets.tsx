import {localNumbers} from "./locales";
import {isMarket,type View} from "./routes"
import { checkIntent } from "./localWallet";
import ReviewCard from "./ReviewCard";
import { useBackdrop } from "./useBackdrop";
import { display as localized } from "./Activity";
import { prepare, report } from "./report";
import { useState, useRef, useEffect } from "react";
import { ArrowDownUp, ChevronDown, Minus, X } from "lucide-react";
import { useLanguage } from "./Language";
import QmsMark from "./QmsMark";
import {feedback} from "./feedback";
import {floorLimit,priceImpact} from "./qwap";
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
import { guard, pause, head, health } from "./network";
import {
  type Tx,
  lookupMarket,
  demo,
  request,
  check,
  explorer,
  short,
} from "./payments";
import { Layers, ArrowRight, Plus, Timer, ChevronLeft, Route } from "lucide-react";
export function TokenIcon({ symbol }: { symbol: string }) {
  return (
    <img
      className="coinGlyph"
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
  route,changeRoute,exitRoute,
  networkWarning,
  account,
  connect,
  record,
  rows,
  retryTrade,
  hidden,
  connecting,
  blocked,
  stop,
  refresh,
}: {
  route:View; changeRoute:(v:View,replace:boolean)=>void;exitRoute:()=>void;
  networkWarning: string;
  account: string;
  connect: () => void;
  hidden: boolean;
  record: (tx: Tx) => void;
  rows: Tx[];
  retryTrade?: Tx;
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
  const continuation = useRef<{
    hash: string;
    account: string;
    output: string;
    minimum: string;
    route: string;
    until: number;
  } | null>(null);
  const nextSignature = useRef<typeof quote>(undefined);
  const canContinue = () => ref.current?.open && !document.hidden;
  const [signing, sign] = useState(false);
  const [approved, setApproved] = useState(false),
    [approvedAsset, setAsset] = useState("");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [completed, setCompleted] = useState<string[]>([]);
  const [approvalStep, setApprovalStep] = useState(false);
  const [denied, deny] = useState(false);
  useEffect(() => {
    if (!retryTrade?.market) return;
    const m = retryTrade.market;
    setPool(m.kind === "Liquidity");
    reset([m.first, m.second]);
    setValues([retryTrade.amount, ""]);
    display(true);
    ref.current?.showModal();
  }, [retryTrade]);
  useEffect(() => {
    if (!pending) return;
    if (approvalStep) {
      const row = rows.find(
        (t) => t.hash === pending || t.previous === pending,
      );
      if (!demo && (!row || row.status === "Pending") && !row?.archived) return;
      if (
        !demo &&
        (row?.status !== "Confirmed" ||
          row.cancelled ||
          row.archived ||
          row.from !== account)
      ) {
        track("");
        say(
          row?.cancelled ? "Cancelled" : row?.archived ? "Activity" : "Failed",
        );
        return;
      }
      let live = true;
      say("Approval confirmed. Review the transaction again.");
      setApproved(true);
      (async () => {
        await check(account);
        await guard();
        const fresh = await plan(account, pair, values[0], pool, bps);
        if (!live) return;
        if (fresh.permissions.includes(approvedAsset)) throw Error();
        if (pool) {
          setCompleted(
            [...completed, approvedAsset].filter(
              (a) => !fresh.permissions.includes(a),
            ),
          );
          setPermissions(fresh.permissions);
        }
        const prior = continuation.current;
        continuation.current = null;
        if (
          pool &&
          !demo &&
          !fresh.approval &&
          permissions.length === 1 &&
          permissions[0] === approvedAsset &&
          prior?.hash === pending &&
          row?.hash === pending &&
          prior.account === account &&
          prior.until > Date.now() &&
          prior.route === fresh.route &&
          prior.minimum === fresh.minimum &&
          prior.output === fresh.output &&
          canContinue()
        ) {
          nextSignature.current = fresh;
        }
        setQuote(fresh);
        setValues([values[0], fresh.output]);
        agree(false);
        confirmImpact(false);
        acknowledge(false);
      })()
        .catch(() => {
          if (live) say("Please check the balance, network and amount.");
        })
        .finally(() => {
          if (live) track("");
        });
      return () => {
        live = false;
      };
    }
    if (!demo) return;
    track("");
    refresh(true, pending);
    ref.current?.close();
  }, [
    pending,
    approvalStep,
    account,
    rows.find((t) => t.hash === pending || t.previous === pending)?.status,
    rows.find((t) => t.hash === pending || t.previous === pending)?.archived,
  ]);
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
      ref.current?.scrollTo(
        0,
        pool && quote && !msg ? 0 : ref.current.scrollHeight,
      );
  }, [quote, pending, msg, denied, visible, signing]);

  const active = visible && !!account && !blocked;
  useEffect(() => {
    let live = true;
    update(undefined);
    setRatio(undefined);
    if (!active) return;
    let reading = false;
    async function load() {
      if (document.hidden || reading || !live) return;
      reading = true;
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
      } finally {
        reading = false;
      }
    }
    load();
    document.addEventListener("visibilitychange", load);
    const timer = setInterval(load, 20000);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", load);
      clearInterval(timer);
    };
  }, [active, account, pair, pool, missing, pending]);
  const amount = values[0];
  const [estimated,setEstimated]=useState<{key:string;output:bigint}>()
  const estimateKey=JSON.stringify([account,pair,amount,pool])
  const [effect,setEffect]=useState<number|null>(null)
  let shortage = ""
  let badAmount = false
  if (amount && !quote) {
    try {
      const input = parseUnits(amount, decimals(pair[0]))
      badAmount = input <= BigInt(0)
      if (funds && input > funds.raw[0]) shortage = pair[0]
      else if (pool && funds && estimated?.key === estimateKey && estimated.output > funds.raw[1])
        shortage = pair[1]
    } catch { badAmount = true }
  }
  const insufficient = !!shortage || badAmount
  const [editingSwap, setEditingSwap] = useState(false)

  useEffect(() => {
    let live = true;
    setEstimate("");setEffect(null);
    failed(false);
    if (!active || missing || busy || quote || pending || !/[1-9]/.test(amount))
      return;
    const timer = setTimeout(async () => {
      try {
        const result = await preview(account, pair, amount, pool);
        if (live){
          setEstimated({key:estimateKey,output:result.output});setEstimate(result.formatted);
          if(!pool){const value=wrapping?0:await priceImpact(result.symbols,result.input,result.output).catch(()=>null)
          if(live)setEffect(value)}
        }
      } catch {
        if (live) failed(true);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [amount, pair, pool, account, active, missing, busy, quote, pending]);
  const waitingForPermission = pool && !demo && !!pending && approvalStep;
  const backdrop = useBackdrop(() => {
    if (busy || waitingForPermission) return;
    if (picker >= 0) pick(-1);
    else ref.current?.close();
  });
  const [risk, setRisk] = useState<string[]>([]);
  const [riskAccepted, acknowledge] = useState(false);
  const [highAccepted, confirmImpact] = useState(false);
  const [time, clock] = useState(Date.now),
    [change, delta] = useState("");
  useEffect(() => {
    if (!quote) {
      delta("");
      return;
    }
    clock(Date.now());
    const id = setInterval(() => clock(Date.now()), 1000);
    return () => clearInterval(id);
  }, [quote]);
  useEffect(() => {
    if (!quote || pool || busy || !active || demo || wrapping) return;
    let live = true,
      inflight = false;
    const id = setInterval(async () => {
      if (inflight || document.hidden || Date.now() / 1000 >= quote.end - 15)
        return;
      inflight = true;
      try {
        const fresh = await preview(account, pair, amount, false);
        if (live)
          delta(
            (
              (Number(fresh.formatted) / Number(quote.output) - 1) *
              100
            ).toLocaleString(lang, {
              maximumFractionDigits: 6,
              signDisplay: "always",
            }) + "%",
          );
      } catch {
        if (live) delta("—");
      } finally {
        inflight = false;
      }
    }, 15000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [quote, pool, busy, active, wrapping, account, pair, amount, lang]);
  const impact = quote?.impact ?? 0;
  const unknownImpact = !pool && quote?.impact === null;
  const needsImpactConsent = unknownImpact || impact > 0.1;
  const amounts = [amount, quote?.output ?? (estimated?.key===estimateKey?estimate:"")];
  const max = funds && !missing ? maximum(pair, funds, pool, ratio) : "";
  function clear() {
    setApproved(false);
    setCompleted([]);
    setPermissions([]);
    setRisk([]);
    acknowledge(false);
    setEstimate("");setEffect(null);
    failed(false);

    setQuote(undefined);
    agree(false);
    say("");
  }
  useEffect(() => {
    if (!quote || pending || nextSignature.current !== quote) return;
    nextSignature.current = undefined;
    if (
      !canContinue() ||
      networkWarning ||
      blocked ||
      risk.length ||
      !pool ||
      quote.approval ||
      demo
    )
      return;
    void action(true);
  }, [quote, pending]);
  async function action(continuing = false) {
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
      const duplicates = rows.filter(
        (t) =>
          t.status === "Pending" &&
          t.market?.kind === (pool ? "Liquidity" : "Swap") &&
          t.market.first === pair[0] &&
          t.market.second === pair[1] &&
          parseUnits(t.amount, decimals(pair[0])) ===
            parseUnits(values[0], decimals(pair[0])),
      );
      const unresolved: string[] = [];
      if (duplicates.length) {
        if (demo)
          return say(
            "An identical transfer is pending. Check Activity before sending again.",
          );
        const latest = await head();
        if (health(latest.time) === "Stalled") throw Error(pause);
        const checks = await Promise.all(
          duplicates.map((old) => lookupMarket(old.hash, account)),
        );
        for (const [index, old] of duplicates.entries()) {
          const info = checks[index];
          if (info.receipt) {
            refresh(false, old.hash);
            return say("Check wallet activity");
          }
          // v1.8–1.9.0 generated a five-minute Qwap deadline before signing,
          // but stored only the later broadcast time. Allow an extra minute.
          if (
            info.missing &&
            old.from === account &&
            old.to?.toLowerCase() === router.toLowerCase() &&
            !old.previous &&
            !old.approval &&
            !old.cancelling &&
            !pool &&
            !wrapping &&
            old.expires == null &&
            old.data == null &&
            old.value == null &&
            Number.isSafeInteger(old.time) &&
            old.time > 0 &&
            latest.time > old.time + 360000
          )
            continue;
          if (
            !old.approval &&
            !old.previous &&
            old.expires &&
            latest.time > old.expires * 1000
          )
            continue;
          if (
            !old.previous &&
            !old.approval &&
            !wrapping &&
            !pool &&
            info.missing &&
            old.time > 0 &&
            latest.time - old.time > 300000
          ) {
            unresolved.push(old.hash);
            continue;
          }
          return say(
            "An identical transfer is pending. Check Activity before sending again.",
          );
        }
      }
      if (
        quote &&
        unresolved.length &&
        (!riskAccepted || unresolved.some((h) => !risk.includes(h)))
      ) {
        setRisk(unresolved);
        acknowledge(false);
        return;
      }
      if (!quote) {
        setRisk(unresolved);
        acknowledge(false);
        await guard();
        const result = await plan(account, pair, values[0], pool, bps);
        confirmImpact(false);
        setCompleted([]);
        setPermissions(result.permissions);
        setQuote(result);
        setValues([values[0], result.output]);
        return;
      }
      if ((!accept && !continuing) || (needsImpactConsent && !highAccepted))
        return;
      await check(account);
      if (quote.end <= Date.now() / 1000 + 15) {
        clear();
        say("Quote changed. Review again.");
        return;
      }
      if (pool && !continuing) {
        const fresh = await plan(account, pair, values[0], true, bps);
        if (
          fresh.permissions.join() !== quote.permissions.join() ||
          fresh.approval !== quote.approval ||
          fresh.output !== quote.output ||
          fresh.minimum !== quote.minimum ||
          fresh.route !== quote.route
        ) {
          setPermissions(fresh.permissions);
          setCompleted([]);
          setQuote(fresh);
          setValues([values[0], fresh.output]);
          agree(false);
          acknowledge(false);
          say("Quote changed. Review again.");
          return;
        }
      }
      if (!pool && !wrapping && !quote.approval) {
        const fresh = await plan(account, pair, values[0], false, bps);
        if (
          fresh.approval ||
          fresh.output !== quote.output ||
          fresh.route !== quote.route ||
          fresh.impact !== quote.impact
        ) {
          delta(
            (
              (Number(fresh.output) / Number(quote.output) - 1) *
              100
            ).toLocaleString(lang, {
              maximumFractionDigits: 6,
              signDisplay: "always",
            }) + "%",
          );
          setQuote(fresh);
          setValues([values[0], fresh.output]);
          agree(false);
          confirmImpact(false);
          acknowledge(false);
          say("Quote changed. Review again.");
          return;
        }
      }
      await request("eth_estimateGas", [quote.tx]);
      const ticket = demo ? undefined : await prepare(quote.tx);
      if (quote.end <= Date.now() / 1000 + 15) {
        clear();
        say("Quote changed. Review again.");
        return;
      }
      await check(account);
      await guard();
      await check(account);
      if (
        continuing &&
        (!canContinue() ||
          quote.approval ||
          quote.tx.to !== router ||
          !pool ||
          quote.tx.from !== account)
      )
        return;
      sign(!demo);
      const hash = await request(
        "eth_sendTransaction",
        [quote.tx],
        pool ? (ref.current ?? undefined) : undefined,
      );
      if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw Error();
      report(ticket, hash);
      if (!demo || !quote.approval)
        record({
          approval: !!quote.approval,
          data: quote.tx.data,
          value: quote.tx.value,
          expires: !quote.approval && !wrapping ? quote.end : undefined,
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
      if (demo || quote.approval) {
        if (quote.approval) {
          if (pool && !demo && canContinue())
            continuation.current = {
              hash,
              account,
              route: quote.route,
              output: quote.output,
              minimum: quote.minimum,
              until: Date.now() + 120000,
            };
          setApproved(false);
          setAsset(quote.approval);
        } else setApproved(false);
        setApprovalStep(!!quote.approval);
        track(hash);
      } else {
        ref.current?.close();
        say("");
      }
      if (!quote.approval) {
        setValues(["", ""]);
        setApproved(false);
      }
      setQuote(undefined);
      agree(false);
    } catch (e: any) {
      if (+e.code === 4100) {
        deny(true);
        stop();
      }
      if (!continuing || +e.code !== 4001) {
        setQuote(undefined);
        setValues([values[0], ""]);
      }
      agree(false);
      say(
        e.message === pause
          ? pause
          : +e.code === 4001
            ? "Request cancelled."
            : feedback(e,"Please check the balance, network and amount."),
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
  useEffect(()=>{
    if(isMarket(route)){
      if(!ref.current?.open)open(route==="Liquidity")
    }else if(ref.current?.open&&!busy&&!waitingForPermission){
      ref.current.close()
    }
  },[route])
  function open(v: boolean) {
    if (!busy && !pending && !(approved && v === pool)) tab(v);
    display(true);
    ref.current?.showModal();
  }
  return (
    <div className="markets" data-guest={(!account && !demo) || undefined}>
      <button onClick={() => changeRoute("Swap",false)}>
        <ArrowDownUp /> {tr("Swap")}
      </button>
      <button onClick={() => changeRoute("Liquidity",false)}>
        <Layers /> {tr("Liquidity")}
      </button>
      <dialog
        className="desk"
        data-review={!!quote || undefined}
        data-liquidity={pool || undefined}
        onClose={() => {
          exitRoute()
          continuation.current = null;
          nextSignature.current = undefined;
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
          if (busy || waitingForPermission) {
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
        {pool && (quote || waitingForPermission) && (
          <ol
            className="depositSteps"
            aria-label={tr("Add liquidity")}
            aria-live="polite"
          >
            {[...completed, ...permissions, ""].map((asset, i) => (
              <li
                key={asset || "deposit"}
                aria-current={i === completed.length ? "step" : undefined}
              >
                <span>{i < completed.length ? "✓" : i + 1}</span>
                {asset
                  ? tr("Token approval") + " · " + asset
                  : tr("Add liquidity")}
              </li>
            ))}
          </ol>
        )}
        {waitingForPermission && (
          <div className="lpWait">
            <div className="line">
              <b>QMS Testnet</b>
              <button
                aria-label={tr("Minimize")}
                title={tr("Minimize")}
                onClick={() => ref.current?.close()}
              >
                <Minus />
              </button>
            </div>
            <div role="status">
              <b>{pair.join(" / ")}</b>
              <h2>
                {tr("Token approval")} · {approvedAsset}
              </h2>
              <p>
                {tr(
                  approved
                    ? "Approval confirmed. Review the transaction again."
                    : "Waiting for network confirmation",
                )}
              </p>
              <a
                href={explorer + "/tx/" + pending}
                target="_blank"
                rel="noreferrer"
              >
                {tr("View on explorer")} ↗
              </a>
            </div>
          </div>
        )}
        <section>
          <div className={quote ? "line tradeHead" : "line"}>
            {quote && <>
              <button type="button" aria-label={tr("Back")} disabled={busy} onClick={clear}><ChevronLeft size={18}/></button>
              <strong>{tr(pool ? "Review liquidity" : "Swap")}</strong>
            </>}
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
          {quote && (
            <div className="lpReview">
              <div className="tradePair">
                {pair.map((s, i) => (
                  <div key={s}>
                    <span><TokenIcon symbol={s} />{s}</span>
                    <b>{hidden ? "••••" : localized(i ? quote.output : values[0], lang)}</b>
                  </div>
                ))}
                <span className="tradeDirection" aria-hidden="true">
                  {pool ? <Plus size={16} /> : <ArrowRight size={16} />}
                </span>
              </div>
              <small>
                1 {pair[0]} ≈{" "}
                {(Number(quote.output) / Number(values[0])).toLocaleString(
                  lang,
                  { maximumSignificantDigits: 8 },
                )}{" "}
                {pair[1]}
              </small>
              {pool && !quote.approval && <strong>✓ {tr("Approved")}</strong>}
            </div>
          )}
          <fieldset hidden={!!quote} disabled={busy || !!pending}>
            <div className="tabs">
              <button
                className={!pool ? "active" : ""}
                onClick={() => {tab(false);changeRoute("Swap",true)}}
              >
                {tr("Swap")}
              </button>
              <button
                className={pool ? "active" : ""}
                onClick={() => {tab(true);changeRoute("Liquidity",true)}}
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
                      placeholder={i ? "—" : (0).toLocaleString(lang,{minimumFractionDigits:2})}
                      readOnly={i === 1}
                      onFocus={() => {if (!i) setEditingSwap(true)}}
                      onBlur={() => setEditingSwap(false)}
                      value={i&&amounts[i]?localized(amounts[i],lang):!i&&!editingSwap?amounts[i].replace(".", (1.1).toLocaleString(lang)[1]):amounts[i]}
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
                                  ? tr("MAX")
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
          {!quote&&shortage&&<p role="alert" className="inputIssue">{tr("Insufficient tQMS balance").replace("tQMS",shortage)}</p>}
          {!quote&&badAmount&&<p role="alert" className="inputIssue">{tr("Enter an amount greater than zero.")}</p>}
          {!quote&&!pool&&estimate&&estimated?.key===estimateKey&&!!Number(amount)&&!hidden&&<div className="liveQuote">
            <div>1 {pair[0]} ≈ {(Number(estimate)/Number(amount)).toLocaleString(lang,{maximumSignificantDigits:7})} {pair[1]}</div>
            <div className={effect!==null&&effect>0.03?"inputIssue":""}>{tr("Price impact")} · {effect===null?"—":effect.toLocaleString(lang,{style:"percent",maximumFractionDigits:3})}</div>
            <div>{tr("Min.")} · {localized(wrapping?estimate:formatUnits(floorLimit(estimated.output,bps),decimals(pair[1])),lang)} {pair[1]}</div>
          </div>}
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
          {(quote?.approval || approved || (pending && approvalStep)) && (
            <div className="approvalSteps" role="note">
              {quote?.approval ? (
                <>
                  <b>
                    {tr("Token approval")} · {quote.approval}
                  </b>
                  {tr("Approval only. Confirm the transaction separately.")}
                </>
              ) : pending && !approved ? (
                tr("Waiting for network confirmation")
              ) : (
                tr("Permission granted. The transaction has not been sent yet.")
              )}
            </div>
          )}
          {demo && quote && quote.end > Date.now() / 1000 + 1 && (
            <ReviewCard
              simulated
              fields={
                checkIntent(
                  account,
                  quote.tx.to,
                  quote.tx.data,
                  BigInt(quote.tx.value || 0),
                ).fields
              }
              fee={quote.fee}
            />
          )}
          {quote && (
            <>
              <div className="reviewTimer">
                <Timer size={14}/> {tr("Review window")} ·{" "}
                {Math.max(0, quote.end - 15 - Math.floor(time / 1000))} s{" "}
                {change && " · Δ " + change}
              </div>
              {!hidden && funds && quote.fee !== "—" && !quote.approval && (
                <details className="afterFunds">
                  <summary>{tr("Available balance")}</summary>
                  {!hidden &&
                    funds &&
                    quote.fee !== "—" &&
                    !quote.approval &&
                    pair.map((s, i) => {
                      const d = decimals(s),
                        balance = funds.raw[i],
                        after =
                          balance +
                          (i && !pool ? BigInt(1) : -BigInt(1)) *
                            parseUnits(i ? quote.output : values[0], d) -
                          (s === "tQMS"
                            ? parseUnits(quote.fee, 18)
                            : BigInt(0));
                      return (
                        <div key={s}>
                          {s} · {localNumbers(formatUnits(balance, d),lang)} → ≈{" "}
                          {localNumbers(formatUnits(after, d),lang)}
                        </div>
                      );
                    })}
                </details>
              )}
              <div className="quoteData">
                <div>
                  {tr(quote.approval ? "Approval fee only" : "Network fee")} ≈{" "}
                  <b title={quote.fee}>
                    {quote.fee === "—"
                      ? "—"
                      : Number(quote.fee).toLocaleString(lang, {
                          maximumSignificantDigits: 6,
                        })}{" "}
                    tQMS
                  </b>
                </div>
                {!hidden && "projection" in quote && quote.projection && (
                  <span className="lpEstimate">
                    <small>{tr("Estimated share after transaction")}</small>
                    <strong>
                      {quote.projection.share.toLocaleString(lang, {
                        style: "percent",
                        maximumSignificantDigits: 5,
                      })}
                    </strong>
                    <span>
                      ≈ +{localized(formatUnits(quote.projection.minted, 18),lang)} LP
                    </span>
                  </span>
                )}
                {!pool && (
                  <div>
                    {tr("Price impact")}
                    <b>
                      {quote.impact === null
                        ? "—"
                        : quote.impact.toLocaleString(lang, {
                            style: "percent",
                            maximumFractionDigits: 3,
                          })}
                    </b>
                  </div>
                )}
                {!pool && <div className="tradeRoute"><Route size={14}/>{quote.route}</div>}
                <div>
                  {tr("Min.")} <b>{localNumbers(quote.minimum,lang)}</b>
                </div>
              </div>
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
              {risk.length > 0 && (
                <div className="swapRisk" role="group">
                  <p>
                    {tr(
                      "The earlier swap is missing but may still confirm. Both swaps could execute. Continue?",
                    )}
                  </p>
                  {risk.map((h) => (
                    <a
                      key={h}
                      target="_blank"
                      rel="noreferrer"
                      href={explorer + "/tx/" + h}
                    >
                      {short(h)} ↗
                    </a>
                  ))}
                  <label className="consent">
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={riskAccepted}
                      onChange={(e) => acknowledge(e.target.checked)}
                    />
                    {tr("I accept the risk of a duplicate swap.")}
                  </label>
                </div>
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
          {!demo && account && networkWarning && (
            <p role="alert" className="marketPause">
              {networkWarning}
            </p>
          )}
          {(!pending || demo) && (
            <button
              type="button"
              className="primary"
              onClick={() => action()}
              disabled={
                insufficient || (!demo && !!account && !!networkWarning) ||
                !!pending ||
                blocked ||
                busy ||
                !!missing ||
                (!pending && !!account && !values[0]) ||
                (!!quote &&
                  ((risk.length > 0 && !riskAccepted) ||
                    !accept ||
                    (needsImpactConsent && !highAccepted)))
              }
            >
              {tr(
                signing
                  ? "Waiting for wallet…"
                  : busy
                    ? "Please wait…"
                    : pending
                      ? "Pending"
                      : !account
                        ? "Connect wallet"
                        : quote
                          ? demo
                            ? "Simulate"
                            : pool
                              ? quote.approval
                                ? "Token approval"
                                : "Add liquidity"
                              : "Confirm in wallet"
                          : "Review details",
              )}
            </button>
          )}
        </section>
      </dialog>
    </div>
  );
}
