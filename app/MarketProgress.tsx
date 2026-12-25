import { TokenIcon } from "./Markets";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  AlertCircle,
  Minus,
  ArrowUpRight,
  RefreshCw,
  X,
} from "lucide-react";
import { useLanguage } from "./Language";
import { short, explorer, type Tx } from "./payments";
import { display } from "./Activity";
export default function MarketProgress({
  row,
  warning,
  hidden,
  finish,
  refresh,
}: {
  row?: Tx;
  warning: string;
  hidden: boolean;
  finish: () => void;
  refresh: () => void;
}) {
  const { tr, lang } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const [mini, minimize] = useState(false);
  const [checking, check] = useState(false);
  const state = row?.status;
  const pending = state === "Pending";
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!pending) return;
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [pending, row?.hash]);
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d || !row) return;
    if (mini) d.close();
    else if (!d.open) d.showModal();
  }, [mini, row]);
  const end = useRef(finish);
  end.current = finish;
  useEffect(() => {
    if (state !== "Confirmed" || row?.market?.kind === "Liquidity") return;
    const timer = setTimeout(() => end.current(), 3200);
    return () => clearTimeout(timer);
  }, [state, row?.market?.kind]);
  useEffect(() => {
    if (!checking) return;
    const timer = setTimeout(() => check(false), 2500);
    return () => clearTimeout(timer);
  }, [checking]);
  if (!row?.market) return null;
  const m = row.market;
  const deposited =
    m.kind === "Liquidity" &&
    state === "Confirmed" &&
    !row.approval &&
    !row.cancelled &&
    !row.cancelling;
  const label = tr(
    row.cancelled
      ? "Cancelled"
      : row.cancelling
        ? "Cancel"
        : row.approval
          ? "Token approval"
          : m.kind,
  );
  const result = tr(
    pending
      ? "Waiting for network confirmation"
      : row.cancelled
        ? "Cancelled"
        : state === "Failed"
          ? "Failed"
          : row.approval
            ? "Approval confirmed. Review the transaction again."
            : m.kind === "Remove liquidity"
              ? "Liquidity withdrawn"
              : m.kind === "Liquidity"
                ? "Liquidity added"
                : "Swap confirmed",
  );
  const icon = pending ? (
    <Clock3 />
  ) : state === "Failed" ? (
    <AlertCircle />
  ) : (
    <CheckCircle2 />
  );
  function close() {
    if (pending) minimize(true);
    else finish();
  }
  return (
    <>
      {mini && (
        <button
          className="txMini"
          data-state={state}
          onClick={() => minimize(false)}
        >
          {icon}
          <span>
            {label} · {tr(row.status)}
          </span>
          <ArrowUpRight />
        </button>
      )}
      <dialog
        aria-label={label}
        ref={ref}
        className="txProgress"
        data-state={state}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <div className="txTop">
          <strong>{label}</strong>
          <button
            aria-label={tr(pending ? "Minimize" : "Close")}
            onClick={close}
          >
            {pending ? <Minus /> : <X />}
          </button>
        </div>
        <div className="txSeal">{icon}</div>
        <h2 role="status">{result}</h2>
        {deposited && (
          <div className="lpSuccess">
            <TokenIcon symbol={m.first} />
            <TokenIcon symbol={m.second} />
            <strong>
              {m.first} / {m.second}
            </strong>
          </div>
        )}
        {pending && (
          <small>
            {tr("Elapsed")} · {Math.max(0, Math.floor((now - row.time) / 1000))}{" "}
            s
          </small>
        )}
        {!hidden && m.kind === "Swap" && m.actual && m.original && (
          <small>
            {tr("Quoted amounts")} · {m.original} {m.second}
          </small>
        )}
        <div className="txPair">
          {hidden || row.approval ? (
            m.first + " / " + m.second
          ) : (
            <>
              <b>
                {display(row.amount, lang)} {m.first}
              </b>
              <span>{m.kind === "Swap" ? "→" : "+"}</span>
              <b>
                {m.actual ? "" : "≈ "}
                {display(m.quote, lang)} {m.second}
              </b>
            </>
          )}
        </div>
        <a href={explorer + "/tx/" + row.hash} target="_blank" rel="noreferrer">
          QMS Testnet · {short(row.hash)} <ArrowUpRight size={15} />
        </a>
        {pending && warning && <p role="alert">{warning}</p>}
        <div className="txControls">
          {pending && (
            <button
              disabled={checking}
              onClick={() => {
                check(true);
                refresh();
              }}
            >
              <RefreshCw size={16} />
              {tr(checking ? "Please wait…" : "Check again")}
            </button>
          )}
          <button className="primary" onClick={close}>
            {tr(pending ? "Minimize" : deposited ? "Done" : "Close")}
          </button>
        </div>
      </dialog>
    </>
  );
}
