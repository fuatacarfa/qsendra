import { useRef, useState } from "react";
import {
  Bell,
  X,
  CheckCheck,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRightLeft,
  Layers,
  ShieldCheck,
  CircleX,
  MinusCircle,
} from "lucide-react";
import { useLanguage } from "./Language";
import { useBackdrop } from "./useBackdrop";
import type { Tx } from "./payments";
export default function Notices({
  items,
  hidden,
  account,
  open,
}: {
  items: Tx[];
  hidden: boolean;
  account: string;
  open: (t: Tx) => void;
}) {
  const { tr, lang } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  const backdrop = useBackdrop(close);
  const list = items
    .filter((t) => !t.archived && (t.from === account || t.to === account))
    .sort((a, b) => b.time - a.time)
    .slice(0, 20);
  const [seen, mark] = useState<string[]>([]);
  const ids = list.map((t) => t.hash + t.status);
  const unread = ids.filter((id) => !seen.includes(id)).length;
  const date = (t: Tx) =>
    new Date(t.time).toLocaleDateString(lang, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const amount = (s: string) =>
    Number.isFinite(Number(s))
      ? Number(s).toLocaleString(lang, { maximumSignificantDigits: 6 })
      : s;
  return (
    <>
      <button
        className="noticeBell"
        aria-label={tr("Notifications")}
        aria-haspopup="dialog"
        onClick={() => {
          ref.current?.showModal();
          ref.current?.querySelector(".noticeFeed")?.scrollTo(0, 0);
        }}
      >
        <Bell size={18} />
        {unread > 0 && <i />}
      </button>
      <dialog
        className="notices"
        aria-label={tr("Notifications")}
        ref={ref}
        {...backdrop}
      >
        <div className="noticeHead">
          <div className="line">
            <h2>
              <Bell size={19} />
              {tr("Notifications")}
              {unread > 0 && <em>{unread}</em>}
            </h2>
            <button aria-label={tr("Close")} onClick={close}>
              <X size={18} />
            </button>
          </div>
          {unread > 0 && (
            <button className="readAll" onClick={() => mark(ids)}>
              <CheckCheck size={16} />
              {tr("Mark all as read")}
            </button>
          )}
        </div>
        <div className="noticeFeed">
          {!list.length && <p>{tr("No notifications")}</p>}
          {list.map((t, i) => {
            const Icon = t.cancelled
              ? CircleX
              : t.approval
                ? ShieldCheck
                : t.market?.kind === "Swap"
                  ? ArrowRightLeft
                  : t.market?.kind === "Liquidity"
                    ? Layers
                    : t.market
                      ? MinusCircle
                      : t.from === account
                        ? ArrowUpRight
                        : ArrowDownLeft;
            return (
              <div key={ids[i]}>
                {(!i || date(list[i - 1]) !== date(t)) && <h3>{date(t)}</h3>}
                <button
                  data-state={t.cancelled ? "Cancelled" : t.status}
                  className="noticeRow"
                  data-unread={!seen.includes(ids[i])}
                  onClick={() => {
                    mark([...seen, ids[i]].slice(-60));
                    close();
                    open(t);
                  }}
                >
                  <i>
                    <Icon size={18} />
                  </i>
                  <strong>
                    {tr(
                      t.cancelled
                        ? "Cancelled"
                        : t.approval
                          ? "Token approval"
                          : t.market?.kind ||
                            (t.from === account ? "Sent" : "Received"),
                    )}
                  </strong>
                  <span>{tr(t.cancelled ? "Cancelled" : t.status)}</span>
                  <small>
                    {new Date(t.time).toLocaleTimeString(lang, {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </small>
                  {!hidden && !t.approval && !t.cancelled && (
                    <b title={t.amount + " " + (t.market?.first || "tQMS")}>
                      {amount(t.amount)} {t.market?.first || "tQMS"}
                    </b>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </dialog>
    </>
  );
}
