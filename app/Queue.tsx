import { useEffect, useRef, useState } from "react";
import { useLanguage } from "./Language";
import { explorer, lookupMarket, short, type Tx } from "./payments";
import { head, health, pause } from "./network";
import { proposal, replace, type Proposal } from "./replace";
import { Clock3, X } from "lucide-react";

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
  return (
    <div className="queueBar">
      <button
        className="networkState"
        data-state={status}
        onClick={() => update((n) => n + 1)}
      >
        <i />
        {tr(status)} {block && <small>#{block.height}</small>}
      </button>
      {account && (
        <button
          className="queueToggle"
          onClick={() => dialog.current?.showModal()}
        >
          <Clock3 size={16} />
          {tr("Pending")} ({pending.length})
        </button>
      )}
      <dialog
        className="queuePanel"
        ref={dialog}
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
          <h2>{tr("Pending transactions")}</h2>
          <button aria-label={tr("Close")} disabled={working} onClick={close}>
            <X />
          </button>
        </div>
        <small>
          QMS Testnet · {tr(status)}{" "}
          {block && " · " + new Date(block.time).toLocaleString(lang)}
        </small>
        {(!block || status === "Stalled") && <p role="alert">{tr(pause)}</p>}
        {!pending.length && <p>{tr("No pending transactions")}</p>}
        {[...pending, ...recent].map((t, i) => (
          <article key={t.hash}>
            {i === pending.length && <h3>{tr("Activity")}</h3>}
            <strong>
              {tr(
                t.cancelling
                  ? "Cancel"
                  : t.approval
                    ? "Token approval"
                    : t.market?.kind ||
                      (t.legacy ? "Transaction details" : "Send"),
              )}{" "}
              · {tr(t.cancelled ? "Cancelled" : t.status)}
            </strong>
            {!hidden && !t.legacy && !t.cancelling && !t.approval && (
              <div>
                {t.amount} {t.market?.first || "tQMS"} →{" "}
                {t.market?.second || short(t.to)}
              </div>
            )}
            <small>{new Date(t.time).toLocaleString(lang)}</small>
            {[t.hash, t.previous].map(
              (h) =>
                h && (
                  <a
                    key={h}
                    href={explorer + "/tx/" + h}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {short(h)} · {tr("View on explorer ↗")}
                  </a>
                ),
            )}
            {t.status === "Pending" && (
              <div className="queueButtons">
                <button
                  disabled={working || blocked}
                  onClick={() => act(t, "check")}
                >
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
