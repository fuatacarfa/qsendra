import {localNumbers} from "./locales";
import { decide } from "./decision";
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
  absent,
  onNetwork,
  account,
  rows,
  hidden,
  blocked,
  refresh,
  record,
  archive,
  retry,
}: {
  absent: Set<string>;
  onNetwork: (warning: string) => void;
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
  const [checking,setChecking]=useState(true)
  function recheck(){setChecking(true);update(n=>n+1)}
  const [tick, update] = useState(0);
  useEffect(() => {
    let active = true;
    let running = false;
    async function poll() {
      if (document.hidden || running) return;
      running = true;
      try {
        const b = await head();
        if (active) setBlock(b);
      } catch {
        if (active) setBlock(undefined);
      } finally {
        if(active)setChecking(false);running = false;
      }
    }
    poll();
    const timer = setInterval(poll, 20000);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("online", poll);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("online", poll);
    };
  }, [tick]);
  const [clock, now] = useState(Date.now);
  useEffect(() => {
    if (!rows.some((t) => t.status === "Pending")) return;
    const id = setInterval(() => {
      if (!document.hidden && dialog.current?.open) now(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, [rows]);
  const status = checking?"Checking network…":health(block?.time || 0);
  const age = block
    ? Math.max(0, Math.floor((Date.now() - block.time) / 1000))
    : 0;
  const ago =
    !checking && block && status !== "Active"
      ? new Intl.RelativeTimeFormat(lang).format(
          age >= 60 ? -Math.floor(age / 60) : -age,
          age >= 60 ? "minute" : "second",
        )
      : "";
  const warning =
    !block || status === "Stalled"
      ? [tr(pause), ago].filter(Boolean).join(" · ")
      : "";
  const stalled = useRef(false);
  useEffect(() => {
    onNetwork(warning);
    if (stalled.current && !warning && account) {
      refresh("");
      say("");
      mark("");
    }
    stalled.current = !!warning;
  }, [warning, account]);
  const list = rows.filter((t) => t.from === account && !t.archived);
  function typical(t: Tx) {
    const values = list
      .filter(
        (r) =>
          r.status === "Confirmed" &&
          r.token === t.token &&
          r.approval === t.approval &&
          r.market?.kind === t.market?.kind &&
          r.time > Date.now() - 7 * 86400000 &&
          r.observedSeconds &&
          r.observedSeconds > 0,
      )
      .slice(0, 15)
      .map((r) => r.observedSeconds!)
      .sort((a, b) => a - b);
    return values.length < 3 || warning || t.previous || absent.has(t.hash)
      ? tr("No reliable estimate")
      : tr("Typical wait · recent confirmations") +
          " ≈ " +
          values[Math.floor(values.length / 2)] +
          " s";
  }
  const pending = list.filter((t) => t.status === "Pending");
  const unseen = pending.filter((t) => absent.has(t.hash) && !t.previous);
  const visible = pending.filter((t) => !unseen.includes(t));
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
    <div className="queueInner">
      <div className="statusDock">
        <details
          ref={info} onToggle={e=>{if(e.currentTarget.open)recheck()}}
          className="networkState"
          data-state={status}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.open = false;
          }}
        >
          <summary title={tr(status)} aria-label={"QMS Testnet · "+tr(status)}>
            {!account && (
              <span className="modeTabs">
                <strong>QMS Testnet</strong>
              </span>
            )}
            <i />
            <span className="networkLabel">{tr(status)}</span>
            <ChevronDown size={14} />
          </summary>
          <div className="networkInfo">
            <strong>
              <Activity size={16} /> QMS Testnet
            </strong>
            <span>
              {tr(status)} {ago} {!checking&&block && <b>#{block.height}</b>}
            </span>
            {!checking&&block && <time>{new Date(block.time).toLocaleString(lang,{timeZone:"UTC"})} UTC</time>}
            <button onClick={recheck}>
              <RefreshCw size={14} />
              {tr("Refresh")}
            </button>
          </div>
        </details>
        {account && (
          <button
            className="queueToggle" aria-label={tr("Pending")+" ("+pending.length+")"} title={tr("Pending")}
            aria-haspopup="dialog"
            onClick={() => {
              recheck();now(Date.now());
              dialog.current?.showModal();
              dialog.current?.querySelector(".queueFeed")?.scrollTo(0, 0);
            }}
          >
            <Clock3 size={16} />
            <span className="pendingLabel">{tr("Pending")}</span>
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
        <div className="noticeHead">
          <div className="line">
            <h2 id="queueTitle">
              <Clock3 size={19} />
              {tr("Pending transactions")} <em>{pending.length}</em>
            </h2>
            <button aria-label={tr("Close")} disabled={working} onClick={close}>
              <X size={19} />
            </button>
          </div>
        </div>
        <div className="queueFeed">
          <div className="chainNote" data-state={status}>
            <strong>
              <i />
              QMS Testnet · {tr(status)} {ago && " · " + ago}
            </strong>
            {!checking&&block && (
              <small>
                #{block.height} · {new Date(block.time).toLocaleString(lang,{timeZone:"UTC"})} UTC
              </small>
            )}
            {!checking&&(!block || status === "Stalled") && (
              <p role="alert">
                <AlertCircle size={16} />
                {tr(pause)}
              </p>
            )}
          </div>
          {!pending.length && <p>{tr("No pending transactions")}</p>}
          {[...visible, ...unseen, ...recent].map((t, i) => (
            <article key={t.hash}>
              {i === visible.length && unseen.length > 0 && (
                <h3 className="unseenTitle">
                  {tr("Not found on QMS")} ({unseen.length})
                </h3>
              )}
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
                  <small>{new Date(t.time).toLocaleString(lang,{timeZone:"UTC"})} UTC</small>
                  {t.status === "Pending" && (
                    <div className="qsBadge">
                      {tr("Elapsed")} ·{" "}
                      {Math.max(0, Math.floor((clock - t.time) / 1000))} s
                      <div>{typical(t)}</div>
                      {t.expires && (
                        <div>
                          {tr("Deadline")} ·{" "}
                          {new Date(t.expires * 1000).toLocaleTimeString(lang,{timeZone:"UTC"})} UTC
                        </div>
                      )}
                      <div>
                        {tr(
                          unseen.includes(t) || missing === t.hash
                            ? "Transaction not found on QMS yet."
                            : t.previous
                              ? "Only one transaction can confirm. Cancellation is not guaranteed."
                              : blocked
                                ? "Use your wallet’s activity screen to speed up or cancel."
                                : "Pending",
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <span className="queueLabel" data-state={t.status}>
                  {tr(t.cancelled ? "Cancelled" : t.status)}
                </span>
              </div>
              {!hidden && !t.legacy && !t.cancelling && !t.approval && (
                <div className="queueAmount">
                  {localNumbers(t.amount,lang)} {t.market?.first || t.token || "tQMS"}{" "}
                  <span>→</span> {t.market?.second || short(t.to)}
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
                  {!t.previous && !unseen.includes(t) && missing !== t.hash && (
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
              {(selected === t.hash || t.status === "Pending") && (
                <div role="status">
                  {selected === t.hash &&
                    (working ? tr("Please wait…") : tr(message))}
                  {t.status === "Pending" && (
                    <>
                      {(missing === t.hash || unseen.includes(t)) && (
                        <p>
                          {tr(
                            "No reliable confirmation was received. Check your wallet history and the explorer. Do not resend this payment.",
                          )}{" "}
                          {tr(
                            "Replacement requires a pending transaction in the wallet.",
                          )}
                        </p>
                      )}
                      <button
                        disabled={working}
                        onClick={async () => {
                          if (
                            await decide(
                              tr(
                                "Remove from this list? Confirmation checks will continue. This does not cancel the transaction. Do not resend.",
                              ),
                              tr,
                            )
                          )
                            archive(t);
                        }}
                      >
                        {tr("Remove from this list")}
                      </button>
                    </>
                  )}
                  {proposalInfo?.hash === t.hash &&
                    !unseen.includes(t) &&
                    !warning &&
                    t.status === "Pending" && (
                      <section className="lpEstimate">
                        <strong>
                          {tr(proposalInfo.cancel ? "Cancel" : "Speed up")} ·{" "}
                          {tr("Nonce")} {Number(proposalInfo.tx.nonce)}
                        </strong>
                        <span>
                          {tr("To")} · {proposalInfo.tx.to}
                        </span>
                        <span>
                          {tr("Maximum fee")} · {localNumbers(proposalInfo.fee,lang)} tQMS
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
        </div>
      </dialog>
    </div>
  );
}
