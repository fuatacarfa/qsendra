import { useState, useRef } from "react";
import { formatUnits } from "ethers";
import { ChevronRight, X } from "lucide-react";
import { useLanguage } from "./Language";
import { TokenIcon } from "./Markets";
import { display } from "./Activity";
import {
  assets,
  pools,
  decimals,
  position,
  withdrawal,
  walletFunds,
  router,
  type Position,
} from "./qwap";
import { check, request, demo, explorer, type Tx } from "./payments";
import { prepare, report } from "./report";

export default function Portfolio({
  account,
  hidden,
  blocked,
  record,
  stop,
  done,
}: {
  account: string;
  hidden: boolean;
  blocked: boolean;
  record: (t: Tx) => void;
  stop: () => void;
  done: (hash: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { lang, tr } = useLanguage();
  const [balances, setBalances] = useState<bigint[]>([]),
    [positions, setPositions] = useState<Position[]>([]),
    [busy, setBusy] = useState(false),
    [message, msg] = useState(""),
    [pending, track] = useState("");
  const [review, set] = useState<{
    p: Position;
    n: bigint;
    q: Awaited<ReturnType<typeof withdrawal>>;
  }>();
  const fmt = (n: bigint, s: string) =>
    hidden ? "••••" : display(formatUnits(n, decimals(s)), lang);
  function error(e: any) {
    if (e.code === 4100) stop();
    msg(e.code === 4001 ? "Cancelled" : "Unable to refresh. Try again.");
  }
  async function open() {
    dialog.current?.showModal();
    if (pending || busy) return;
    set(undefined);
    setBusy(true);
    msg("");
    setBalances([]);
    setPositions([]);
    try {
      const data = await Promise.allSettled(
        Object.keys(pools).map((k) => position(account, k)),
      );
      setPositions(
        data.flatMap((r) =>
          r.status === "fulfilled" && r.value.balance ? [r.value] : [],
        ),
      );
      if (data.some((r) => r.status === "rejected"))
        msg("Unable to refresh. Try again.");
      const funds = await Promise.all(
        [0, 2].map((i) => walletFunds(account, assets.slice(i, i + 2))),
      );
      setBalances(funds.flatMap((f) => f.raw));
    } catch (e) {
      error(e);
    } finally {
      setBusy(false);
    }
  }
  async function preview(p: Position, percent: number) {
    setBusy(true);
    msg("");
    try {
      const n = (p.balance * BigInt(percent)) / BigInt(100);
      set({ p, n, q: await withdrawal(account, p.pair.join("-"), n, 50) });
    } catch (e) {
      error(e);
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!review || busy || blocked || hidden || pending) return;
    const { p, q } = review;
    setBusy(true);
    msg("");
    try {
      const ticket = demo ? undefined : await prepare(q.tx);
      await check(account);
      await request("eth_estimateGas", [q.tx]);
      if (q.end < Date.now() / 1000 + 20) throw Error();
      const hash = await request("eth_sendTransaction", [q.tx]);
      if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw Error();
      track(hash);
      set(undefined);
      report(ticket, hash);
      if (!q.approval)
        record({
          hash,
          from: account,
          to: router,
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
      await poll(hash, q.approval);
    } catch (e) {
      set(undefined);
      error(e);
    } finally {
      setBusy(false);
    }
  }
  const approval = useRef(false);
  async function poll(hash: string, isApproval: boolean) {
    approval.current = isApproval;
    setBusy(true);
    msg("Pending");
    try {
      for (let i = 0; i < 20 && dialog.current; i++) {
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
            dialog.current?.close();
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
    <>
      <button className="assetOpen" disabled={blocked} onClick={open}>
        {tr("My assets")} <ChevronRight />
      </button>
      <dialog
        className="assetSheet"
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <section>
          <h2>
            {tr(review ? "Remove liquidity" : "My assets")}
            <button
              aria-label={tr("Close")}
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </h2>
          {!review ? (
            <>
              {assets.map((s, i) => (
                <div className="assetLine" key={s}>
                  <TokenIcon symbol={s} />
                  {s}
                  <b>{balances[i] != null ? fmt(balances[i], s) : "—"}</b>
                </div>
              ))}
              <h3>{tr("My positions")}</h3>
              {!positions.length && !busy && !message && (
                <small>{tr("No positions")}</small>
              )}
              {positions.map((p) => (
                <article key={p.id}>
                  <strong>{p.pair.join(" / ")}</strong>
                  <p>
                    {fmt(p.balance, "tQMS")} LP{" "}
                    {hidden
                      ? ""
                      : " · " +
                        (Number(p.balance) / Number(p.total)).toLocaleString(
                          lang,
                          { style: "percent", maximumSignificantDigits: 5 },
                        )}
                  </p>
                  {p.pair.map((s, i) => (
                    <div key={s}>
                      {fmt((p.ratio[i] * p.balance) / p.total, s)} {s}
                    </div>
                  ))}
                  {!hidden && (
                    <>
                      <p>{tr("Remove liquidity")}</p>
                      <div className="assetChoices">
                        {[25, 50, 75, 100].map((x) => (
                          <button
                            key={x}
                            disabled={busy || blocked || !!pending}
                            onClick={() => preview(p, x)}
                          >
                            {x === 100 ? "MAX" : x + "%"}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </article>
              ))}
            </>
          ) : (
            <>
              <b>
                {review.p.pair.join(" / ")} · {fmt(review.n, "tQMS")} LP
              </b>
              {review.p.pair.map((s, i) => (
                <article key={s}>
                  {fmt(review.q.outputs[i], s)} {s}
                  <br />
                  <small>
                    Min. {fmt(review.q.limits[i], s)} {s}
                  </small>
                </article>
              ))}
              <p>Qwap · {tr("Slippage")} 0.5%</p>
              <small>{router}</small>
              <p>
                {tr("Network fee")} ≈ {review.q.fee} tQMS
              </p>
              <button
                className="primary"
                disabled={busy || blocked || hidden}
                onClick={confirm}
              >
                {review.q.approval
                  ? tr("Token approval") + " · LP"
                  : tr("Confirm in wallet")}
              </button>
              <button onClick={() => set(undefined)} disabled={busy}>
                {tr("Back")}
              </button>
            </>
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
      </dialog>
    </>
  );
}
