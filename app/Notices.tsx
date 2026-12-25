import { useRef, useState } from "react";
import { Bell, X } from "lucide-react";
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
    .slice(0, 20);
  const [seen, mark] = useState<string[]>([]);
  const ids = list.map((t) => t.hash + t.status);
  return (
    <>
      <button
        className="noticeBell"
        aria-label={tr("Notifications")}
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        <Bell size={18} />
        {ids.some((id) => !seen.includes(id)) && <i />}
      </button>
      <dialog
        className="notices"
        aria-label={tr("Notifications")}
        ref={ref}
        {...backdrop}
      >
        <div className="line">
          <h2>{tr("Notifications")}</h2>
          <button aria-label={tr("Close")} onClick={close}>
            <X />
          </button>
        </div>
        {list.length ? (
          <button onClick={() => mark(ids)}>{tr("Mark all as read")}</button>
        ) : (
          <p>{tr("No notifications")}</p>
        )}
        {list.map((t, i) => (
          <button
            key={t.hash}
            className="noticeRow"
            data-unread={!seen.includes(ids[i])}
            onClick={() => {
              mark([...seen, ids[i]].slice(-60));
              close();
              open(t);
            }}
          >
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
            <span>{tr(t.status)}</span>
            <small>{new Date(t.time).toLocaleString(lang)}</small>
            {!hidden && !t.approval && !t.cancelled && (
              <b>
                {t.amount} {t.market?.first || "tQMS"}
              </b>
            )}
          </button>
        ))}
      </dialog>
    </>
  );
}
