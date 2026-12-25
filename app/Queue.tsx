import { useEffect, useRef, useState } from "react";
import { useLanguage } from "./Language";
import { explorer, lookupMarket, short, type Tx } from "./payments";
import { head, health, pause } from "./network";
import { proposal, replace, type Proposal } from "./replace";
import { useBackdrop } from "./useBackdrop";
import {
  Clock3,
  X,
  ChevronDown,
  Activity,
  ArrowUpRight,
  RefreshCw,
  ArrowLeftRight,
  Layers,
  Send,
  AlertCircle,
} from "lucide-react";

export default function Queue({
  account,
  rows,
  hidden,
  blocked,
  refresh,
  record,
  archive,
  retry,
}: {
  account: string;
  rows: Tx[];
  hidden: boolean;
  blocked: boolean;
  refresh: (hash: string) => void;
  record: (t: Tx) => void;
  archive: (t: Tx) => void;
  retry: (t: Tx) => void;
}) {
  const { tr, lang } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [block, setBlock] = useState<{ time: number; height: number }>();
  const [proposalInfo, review] = useState<Proposal>();
  const [message, say] = useState("");
  const [selected, select] = useState("");
  const [working, wait] = useState(false);
  const [missing, mark] = useState("");
  const [tick, update] = useState(0);
  useEffect(() => {
    let active = true;
    async function poll() {
      try {
        const b = await head();
        if (active) setBlock(b);
      } catch {
        if (active) setBlock(undefined);
      }
    }
    poll();
    const timer = setInterval(poll, 20000);
    window.addEventListener("online", poll);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("online", poll);
    };
  }, [tick]);
  const status = health(block?.time || 0);
  const list = rows.filter((t) => t.from === account && !t.archived);
  const pending = list.filter((t) => t.status === "Pending");
  const recent = list
    .filter(
      (t) =>
        t.status === "Failed" ||
        t.cancelled ||
        t.approval ||
        t.previous ||
        t.legacy,
    )
    .filter((t) => t.status !== "Pending")
    .slice(0, 10);
  function close() {
    if (!working) dialog.current?.close();
  }
  async function act(t: Tx, action: string) {
    if (blocked || working) return;
    wait(true);
    select(t.hash);
    say("");
    mark("");
    const info = proposalInfo;
    review(undefined);
    try {
      if (action === "check") {
        update((n) => n + 1);
        const state = await lookupMarket(t.hash, account);
        if (state.missing && !t.previous) mark(t.hash);
        say(
          state.missing
            ? "Transaction not found on QMS yet."
            : state.receipt
              ? "Please wait…"
              : "Pending",
        );
        refresh(t.hash);
      } else if (action === "confirm" && info && info.hash === t.hash) {
        const hash = await replace(t, info);
        if (!/^0x[0-9a-f]{64}$/i.test(hash) || hash === t.hash)
          throw Error("Check wallet activity");
        record({
          ...t,
          previous: t.hash,
          hash,
          time: Date.now(),
          cancelling: info.cancel,
        });
        select(hash);
        say("Pending");
      } else if (action === "speed" || action === "cancel") {
        review(await proposal(t, action === "cancel"));
      }
    } catch (e: any) {
      const known = [
        pause,
        "Use your wallet’s activity screen to speed up or cancel.",
        "Transaction unavailable or already processed.",
        "Request cancelled.",
        "Check wallet activity",
        "Details changed. Review again.",
      ];
      say(
        known.includes(e.message) ? e.message : "Unable to refresh. Try again.",
      );
    } finally {
      wait(false);
    }
  }
  const backdrop = useBackdrop(close);
  const info = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (e: Event) => {
      if (info.current && !info.current.contains(e.target as Node))
        info.current.open = false;
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  return (
    <div className="queueBar">
      <div className="statusDock">
        <details
          ref={info}
          className="networkState"
          data-state={status}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.open = false;
          }}
        >
          <summary>
            <i />
            {tr(status)}
            <ChevronDown size={14} />
          </summary>
          <div className="networkInfo">
            <strong>
              <Activity size={16} /> QMS Testnet
            </strong>
            <span>
              {tr(status)} {block && <b>#{block.height}</b>}
            </span>
            {block && <time>{new Date(block.time).toLocaleString(lang)}</time>}
            <button onClick={() => update((n) => n + 1)}>
              <RefreshCw size={14} />
              {tr("Refresh")}
            </button>
          </div>
        </details>
        {account && (
          <button
            className="queueToggle"
            aria-haspopup="dialog"
            onClick={() => {
              dialog.current?.showModal();
              dialog.current?.scrollTo(0, 0);
            }}
          >
            <Clock3 size={16} />
            {tr("Pending")}{" "}
            <b data-count={pending.length}>({pending.length})</b>
          </button>
        )}
      </div>
      <dialog
        className="queuePanel"
        ref={dialog}
        {...backdrop}
        aria-labelledby="queueTitle"
        onCancel={(e) => {
          if (working) e.preventDefault();
        }}
        onClose={() => {
          review(undefined);
          say("");
          mark("");
        }}
      >
        <div className="line">
          <h2 id="queueTitle">
            <Clock3 size={21} />
            {tr("Pending transactions")} <b>{pending.length}</b>
          </h2>
          <button aria-label={tr("Close")} disabled={working} onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="chainNote" data-state={status}>
          <strong>
            <i />
            QMS Testnet · {tr(status)}
          </strong>
          {block && (
            <small>
              #{block.height} · {new Date(block.time).toLocaleString(lang)}
            </small>
          )}
          {(!block || status === "Stalled") && (
            <p role="alert">
              <AlertCircle size={16} />
              {tr(pause)}
            </p>
          )}
        </div>
        {!pending.length && <p>{tr("No pending transactions")}</p>}
        {[...pending, ...recent].map((t, i) => (
          <article key={t.hash}>
            {i === pending.length && <h3>{tr("Activity")}</h3>}
            <div className="queueItem">
              <span className="queueIcon">
                {t.market?.kind === "Swap" ? (
                  <ArrowLeftRight size={19} />
                ) : t.market ? (
                  <Layers size={19} />
                ) : (
                  <Send size={18} />
                )}
              </span>
              <div>
                <strong>
                  {tr(
                    t.cancelling
                      ? "Cancel"
                      : t.approval
                        ? "Token approval"
                        : t.market?.kind ||
                          (t.legacy ? "Transaction details" : "Send"),
                  )}
                </strong>
                <small>{new Date(t.time).toLocaleString(lang)}</small>
              </div>
              <span className="queueLabel" data-state={t.status}>
                {tr(t.cancelled ? "Cancelled" : t.status)}
              </span>
            </div>
            {!hidden && !t.legacy && !t.cancelling && !t.approval && (
              <div className="queueAmount">
                {t.amount} {t.market?.first || "tQMS"} <span>→</span>{" "}
                {t.market?.second || short(t.to)}
              </div>
            )}
            {[t.hash, t.previous].map(
              (h) =>
                h && (
                  <a
                    key={h}
                    href={explorer + "/tx/" + h}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <code>{short(h)}</code>
                    <span>
                      {tr("View on explorer ↗").replace(/↗/g, "")}{" "}
                      <ArrowUpRight size={14} />
                    </span>
                  </a>
                ),
            )}
            {t.status === "Pending" && (
              <div className="queueButtons">
                <button
                  disabled={working || blocked}
                  onClick={() => act(t, "check")}
                >
                  <RefreshCw size={14} />
                  {tr("Check again")}
                </button>
                {!t.previous && (
                  <>
                    {t.value != null && (
                      <button
                        disabled={working || blocked}
                        onClick={() => act(t, "speed")}
                      >
                        {tr("Speed up")}
                      </button>
                    )}
                    <button
                      disabled={working || blocked}
                      onClick={() => act(t, "cancel")}
                    >
                      {tr("Cancel")}
                    </button>
                  </>
                )}
              </div>
            )}
            {selected === t.hash && (
              <div role="status">
                {working ? tr("Please wait…") : tr(message)}
                {missing === t.hash && t.status === "Pending" && (
                  <>
                    <p>
                      {tr(
                        "No reliable confirmation was received. Check your wallet history and the explorer. Do not resend this payment.",
                      )}
                    </p>
                    <button
                      disabled={working}
                      onClick={() => {
                        if (
                          confirm(
                            tr(
                              "Stop tracking here? This does not cancel the transaction. Do not send it again.",
                            ),
                          )
                        )
                          archive(t);
                      }}
                    >
                      {tr("Stop tracking here")}
                    </button>
                  </>
                )}
                {proposalInfo?.hash === t.hash && t.status === "Pending" && (
                  <section className="lpEstimate">
                    <strong>
                      {tr(proposalInfo.cancel ? "Cancel" : "Speed up")} · Nonce{" "}
                      {Number(proposalInfo.tx.nonce)}
                    </strong>
                    <span>
                      {tr("To")} · {proposalInfo.tx.to}
                    </span>
                    <span>
                      {tr("Network fee")} MAX · {proposalInfo.fee} tQMS
                    </span>
                    <small>
                      {tr(
                        "Only one transaction can confirm. Cancellation is not guaranteed.",
                      )}
                    </small>
                    <button
                      className="primary"
                      disabled={working || blocked}
                      onClick={() => act(t, "confirm")}
                    >
                      {tr("Confirm in wallet")}
                    </button>
                    <button onClick={() => review(undefined)}>
                      {tr("Back")}
                    </button>
                  </section>
                )}
              </div>
            )}
            {t.status === "Failed" && !t.cancelling && !t.legacy && (
              <button
                disabled={working || blocked}
                onClick={() => {
                  close();
                  retry(t);
                }}
              >
                {tr("Retry")}
              </button>
            )}
          </article>
        ))}
      </dialog>
    </div>
  );
}
