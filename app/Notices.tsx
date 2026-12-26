import { useEffect, useRef, useState } from "react";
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
import { demo, type Tx } from "./payments";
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
  const key = "qs-notices-19480-" + account.toLowerCase();
  const [since] = useState(() => {
    const now = Math.floor(Date.now() / 1000) * 1000;
    try {
      const start = Number(localStorage.getItem(key));
      if (Number.isSafeInteger(start) && start > 0 && start <= now)
        return start;
    } catch {}
    return now;
  });
  const readKey = key + "-read";
  function readIds(): string[] {
    try {
      const data = JSON.parse(localStorage.getItem(readKey) ?? "[]");
      if (Array.isArray(data))
        return data.filter((id) => typeof id === "string");
    } catch {}
    return [];
  }
  const [seen, setSeen] = useState(() => new Set(readIds()));
  const [storageError, failed] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(key, String(since));
    } catch {
      failed(true);
    }
    if (demo) return;
    const sync = (event: StorageEvent) => {
      if (event.key === readKey)
        setSeen((prev) => new Set([...prev, ...readIds()]));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key, since]);
  function mark(ids: string[]) {
    const next = new Set([...seen, ...readIds(), ...ids]);
    setSeen(next);
    try {
      localStorage.setItem(readKey, JSON.stringify([...next]));
    } catch {
      failed(true);
    }
  }
  const id = (t: Tx) =>
    t.hash.toLowerCase() + ":" + (t.cancelled ? "Cancelled" : t.status);
  const list = items.filter(
    (t) =>
      !t.archived &&
      !t.legacy &&
      (t.from === account || t.to === account) &&
      (t.time >= since || seen.has(t.hash.toLowerCase() + ":Pending")) &&
      !seen.has(id(t)),
  );
  const ids = list.map(id);
  const unread = list.length;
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
          {storageError && (
            <p role="alert">{tr("Browser storage unavailable.")}</p>
          )}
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
                  data-unread="true"
                  onClick={() => {
                    mark([ids[i]]);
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
                    <b
                      title={
                        t.amount + " " + (t.market?.first || t.token || "tQMS")
                      }
                    >
                      {amount(t.amount)} {t.market?.first || t.token || "tQMS"}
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
