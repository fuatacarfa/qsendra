import { useBackdrop } from "./useBackdrop";
import { useEffect, useRef, useState } from "react";
import {
  X,
  Eye,
  EyeOff,
  LockKeyhole,
  Download,
  Fingerprint,
  ArrowRight,
  WalletCards,
  Plus,
  ChevronRight,
  ArrowLeft,
  FileKey2,
} from "lucide-react";
import { useLanguage } from "./Language";
import { internal, setInternalProvider } from "./payments";
import { current as readVault } from "./vaultStorage";
import type { Review, Vault } from "./localWallet";
import Wordmark from "./Wordmark";
type Ask = {
  review: Review;
  resolve: (s: string) => void;
  reject: (e: unknown) => void;
};
function strong(value: string) {
  const word = value.normalize("NFKC").trim().toLowerCase();
  const simple = word.replace(/[^a-z0-9]/g, "");
  return (
    Array.from(word).length >= 12 &&
    !/^(.{1,6})\1+$/u.test(word) &&
    !/^(?:password|passw0rd|iloveyou|qwerty|letmein|changeme|admin|welcome|qsendra|parola|abcdef|123456|098765|zxcvbn|qazwsx|1234abcd|correcthorsebatterystaple)[0-9a-z]{0,12}$/.test(
      simple,
    ) &&
    !/^(?:0123456789|1234567890|9876543210|123456789|12345678)/.test(word)
  );
}
const sessionKey = "qs-vault-view",
  idleMs = 15 * 60_000;
export default function VaultPanel({
  login,
  account,
}: {
  login: (a: string) => void;
  account: string;
}) {
  const { tr } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null),
    password = useRef<HTMLInputElement>(null),
    nextPassword = useRef<HTMLInputElement>(null),
    confirm = useRef<HTMLInputElement>(null);
  const [vault, setVault] = useState<Vault | null>(null),
    [page, setPage] = useState(""),
    [busy, wait] = useState(false),
    [error, say] = useState(""),
    [saved, save] = useState(false),
    [ask, setAsk] = useState<Ask | null>(null);
  const waiting = useRef<Ask | null>(null);
  const expires = useRef(0);
  type Session = {
    wallet: import("ethers").Wallet;
    until: number;
    started: number;
  };
  const session = useRef<Session | null>(null),
    generation = useRef(0);
  const [seconds, tick] = useState(0);
  function lock() {
    generation.current++;
    session.current = null;
    tick(0);
  }
  function remaining() {
    const s = session.current;
    if (!s) return 0;
    const ms = Math.min(
      s.until - Date.now(),
      idleMs - (performance.now() - s.started),
    );
    return ms > 0 && ms <= idleMs ? Math.ceil(ms / 1000) : 0;
  }
  function start(wallet: Session["wallet"]) {
    session.current = {
      wallet,
      until: Date.now() + idleMs,
      started: performance.now(),
    };
    tick(remaining());
  }
  useEffect(() => {
    function update() {
      if (!session.current) return;
      const left = remaining();
      if (!left) lock();
      else tick(left);
    }
    function storage(e: StorageEvent) {
      if (e.key === null || e.key === "qsendra-testnet-v1") lock();
    }
    const timer = setInterval(update, 1000);
    window.addEventListener("pagehide", lock);
    window.addEventListener("pageshow", update);
    window.addEventListener("storage", storage);
    return () => {
      generation.current++;
      session.current = null;
      clearInterval(timer);
      window.removeEventListener("pagehide", lock);
      window.removeEventListener("pageshow", update);
      window.removeEventListener("storage", storage);
    };
  }, []);
  const ready = seconds > 0 && session.current?.wallet.address === account;
  const quick = page === "sign" && ready;
  function remember(addr: string) {
    expires.current = Date.now() + idleMs;
    try {
      sessionStorage.setItem(
        sessionKey,
        JSON.stringify({ addr, until: expires.current }),
      );
    } catch {}
  }
  useEffect(() => {
    let active = true;
    async function resume() {
      try {
        if (account || sessionStorage.getItem("qs-active")) return;
        const saved = sessionStorage.getItem(sessionKey);
        if (!saved) return;
        const { addr, until } = JSON.parse(saved);
        const m = await import("./localWallet");
        if (
          !active ||
          internal ||
          sessionStorage.getItem(sessionKey) !== saved ||
          sessionStorage.getItem("qs-active")
        )
          return;
        if (
          !Number.isSafeInteger(until) ||
          until <= Date.now() ||
          until > Date.now() + idleMs ||
          m.current()?.address !== addr
        ) {
          sessionStorage.removeItem(sessionKey);
          return;
        }
        expires.current = until;
        setInternalProvider(m.provider(addr, prompt));
        login(addr);
      } catch {}
    }
    resume();
    return () => {
      active = false;
    };
  }, [account]);
  useEffect(() => {
    if (!internal || !account) return;
    let timer: number;
    const checkTime = (e?: Event) => {
      clearTimeout(timer);
      const remaining = expires.current - Date.now();
      if (remaining <= 0 || remaining > idleMs) {
        lock();
        close();
        login("");
        return;
      }
      if (
        e?.isTrusted &&
        ["pointerdown", "keydown", "wheel", "touchstart"].includes(e.type) &&
        !document.hidden
      )
        remember(account);
      timer = window.setTimeout(
        checkTime,
        Math.max(1, expires.current - Date.now()),
      );
    };
    const events = [
      "pointerdown",
      "keydown",
      "wheel",
      "touchstart",
      "focus",
      "pageshow",
      "visibilitychange",
    ];
    events.forEach((k) =>
      window.addEventListener(k, checkTime, { capture: true, passive: true }),
    );
    checkTime();
    return () => {
      clearTimeout(timer);
      events.forEach((k) => window.removeEventListener(k, checkTime, true));
    };
  }, [account]);
  const [visible, setVisible] = useState([false, false, false]);
  function wipe() {
    setVisible([false, false, false]);
    if (password.current) password.current.value = "";
    if (nextPassword.current) nextPassword.current.value = "";
    if (confirm.current) confirm.current.value = "";
  }
  function close() {
    wipe();
    ref.current?.close();
    setPage("");
    say("");
    setAsk(null);
    waiting.current?.reject(
      Object.assign(Error("Request cancelled."), { code: 4001 }),
    );
    waiting.current = null;
  }
  function open(next: string, v: Vault | null) {
    wipe();
    setVault(v);
    setPage(next);
    save(false);
    say("");
    ref.current?.showModal();
  }
  useEffect(() => {
    function show() {
      if (ref.current?.open || waiting.current) return;
      try {
        const v = readVault();
        open(v && internal ? "manage" : "menu", v);
        // Load signing code only after the menu is available.
        void import("./localWallet").catch(() => {});
      } catch {
        open("invalid", null);
      }
    }
    window.addEventListener("qs-open-vault", show);
    return () => {
      window.removeEventListener("qs-open-vault", show);
      waiting.current?.reject(Object.assign(Error(), { code: 4001 }));
    };
  }, []);
  function prompt(review: Review) {
    return new Promise<string>((resolve, reject) => {
      if (waiting.current || ref.current?.open)
        return reject(Object.assign(Error(), { code: 4001 }));
      const a = { review, resolve, reject };
      waiting.current = a;
      setAsk(a);
      try {
        const v = readVault();
        if (!v) throw Error();
        open("sign", v);
      } catch {
        close();
      }
    });
  }
  async function submit(device = false) {
    if (busy) return;
    const epoch = generation.current;
    const pw = password.current?.value || "";
    const next = nextPassword.current?.value || "";
    if (
      (page === "new" || page === "change") &&
      Array.from((page === "new" ? pw : next).trim()).length >= 12 &&
      !strong(page === "new" ? pw : next)
    ) {
      say("Choose a less predictable password.");
      return;
    }
    if (page === "change") {
      if (!strong(next) || next !== confirm.current?.value) {
        say("Use matching passwords of at least 12 characters.");
        return;
      }
      if (next.normalize("NFKC") === pw.normalize("NFKC")) {
        say("Choose a different password.");
        return;
      }
    }
    if (page === "new" && (!strong(pw) || pw !== confirm.current?.value)) {
      say("Use matching passwords of at least 12 characters.");
      return;
    }
    setVisible([false, false, false]);
    wait(true);
    say("");
    try {
      const m = await import("./localWallet");
      if (page === "new") {
        if (m.current()) throw Error();
        const v = await m.create(pw);
        if (m.current()) throw Error();
        localStorage.setItem(m.storeKey, JSON.stringify(v));
        open("backup", m.current());
        return;
      }
      if (!vault) throw Error();
      if (page !== "restore" && m.current()?.json !== vault.json) throw Error();
      if (page === "change") {
        const original = localStorage.getItem(m.storeKey);
        if (
          !original ||
          vault.address !== account ||
          m.current()?.json !== vault.json
        )
          throw Error();
        const updated = await m.changePassword(vault, pw, next);
        if (
          generation.current !== epoch ||
          !ref.current?.open ||
          localStorage.getItem(m.storeKey) !== original
        )
          throw Error();
        localStorage.setItem(m.storeKey, JSON.stringify(updated));
        lock();
        open("changed", updated);
        return;
      }
      if (page === "pass") {
        const v = await m.enroll(vault, pw);
        if (epoch !== generation.current || m.current()?.json !== vault.json)
          throw Error();
        localStorage.setItem(m.storeKey, JSON.stringify(v));
        open("manage", v);
        return;
      }
      if (quick && !remaining()) {
        lock();
        return;
      }
      const wallet = quick
        ? session.current!.wallet
        : await m.unlock(vault, pw, device);
      if (epoch !== generation.current || !ref.current?.open) return;
      if (page !== "restore" && m.current()?.json !== vault.json) throw Error();
      if (page === "remove") {
        if (
          !saved ||
          !window.confirm(
            tr(
              "Remove this wallet from this browser? You will need your backup and password.",
            ),
          )
        )
          return;
        if (m.current()?.json !== vault.json) throw Error();
        localStorage.removeItem(m.storeKey);
        sessionStorage.removeItem(sessionKey);
        lock();
        close();
        setInternalProvider(null);
        login("");
        return;
      }
      if (page === "export") {
        download();
        open("manage", vault);
        return;
      }
      if (ask) {
        if (
          waiting.current !== ask ||
          m.current()?.address !== account ||
          wallet.address !== account ||
          !internal ||
          Date.now() >= expires.current
        )
          throw Error();
        if (!quick) start(wallet);
        const current = ask;
        waiting.current = null;
        try {
          current.resolve(
            await current.review.sign(
              wallet,
              () =>
                session.current?.wallet === wallet &&
                remaining() > 0 &&
                !!internal &&
                Date.now() < expires.current &&
                m.current()?.address === account,
            ),
          );
        } catch (e) {
          current.reject(e);
        }
        close();
        return;
      }
      if (page === "restore") {
        const existing = m.current();
        if (existing && existing.address !== wallet.address) throw Error();
        if (
          existing &&
          existing.json !== vault.json &&
          !window.confirm(
            tr(
              "Replace the wallet on this device with this backup? Its password will become active.",
            ),
          )
        )
          return;
        if (!existing || existing.json !== vault.json) {
          if (m.current()?.json !== existing?.json) throw Error();
          localStorage.setItem(
            m.storeKey,
            JSON.stringify({ ...vault, device: existing?.device }),
          );
        }
      }
      start(wallet);
      setInternalProvider(m.provider(wallet.address, prompt));
      close();
      remember(wallet.address);
      login(wallet.address);
    } catch (err) {
      say(
        err instanceof Error && err.message === "invalid-password"
          ? "Incorrect password."
          : page === "pass" || device
            ? "Passkey unavailable. Use your password."
            : "Check the password, backup and browser storage.",
      );
    } finally {
      wipe();
      wait(false);
    }
  }
  function download() {
    const file = new Blob(
      [
        JSON.stringify({
          version: vault!.version,
          address: vault!.address,
          json: vault!.json,
        }),
      ],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file);
    a.download = "Qsendra-" + vault!.address.slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    save(true);
  }
  const file = useRef<HTMLInputElement>(null);
  function menu() {
    try {
      open("menu", readVault());
    } catch {
      open("invalid", null);
    }
  }
  const backdrop = useBackdrop(() => {
    if (!busy) close();
  });
  const unlock = page === "unlock" || page === "sign";
  return (
    <dialog
      {...backdrop}
      className="vault"
      ref={ref}
      aria-label="Qsendra Wallet"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="line">
        {["new", "unlock", "restore"].includes(page) && (
          <button aria-label={tr("Back")} disabled={busy} onClick={menu}>
            <ArrowLeft />
          </button>
        )}
        <strong>Qsendra Wallet</strong>
        <button disabled={busy} aria-label={tr("Close")} onClick={close}>
          <X />
        </button>
      </div>
      <div className="vaultFace">
        <Wordmark />
        <LockKeyhole />
        <small>QMS TESTNET · 19480</small>
        <code>
          {vault?.address ||
            tr(
              page === "menu"
                ? "Your wallet on this device"
                : "New testnet address",
            )}
        </code>
      </div>
      {page === "invalid" ? (
        <p role="alert">
          {tr("Check the password, backup and browser storage.")}
        </p>
      ) : (
        <>
          {page === "menu" && (
            <div className="walletOptions">
              <button
                className="createChoice"
                disabled={!!vault}
                onClick={() => open("new", null)}
              >
                <Plus />
                <span>
                  <strong>{tr("Create wallet")}</strong>
                  <small>{tr("New testnet address")}</small>
                </span>
                <ChevronRight />
              </button>
              <button
                className="unlockChoice"
                disabled={!vault}
                onClick={() => open("unlock", vault)}
              >
                <WalletCards />
                <span>
                  <strong>{tr("Unlock wallet")}</strong>
                  <small>
                    {tr(
                      vault
                        ? "Your wallet on this device"
                        : "No wallet saved here",
                    )}
                  </small>
                </span>
                <ChevronRight />
              </button>
              <button
                className="restoreChoice"
                onClick={() => file.current?.click()}
              >
                <FileKey2 />
                <span>
                  <strong>{tr("Restore backup")}</strong>
                  <small>{tr("Encrypted JSON and password")}</small>
                </span>
                <ChevronRight />
              </button>
              <input
                hidden
                type="file"
                ref={file}
                accept=".json,application/json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  try {
                    if (f.size > 8192) throw Error();
                    const m = await import("./localWallet"),
                      next = m.parseBackup(await f.text());
                    if (!ref.current?.open || !file.current) return;
                    if (vault && next.address !== vault.address) {
                      say("Use a new browser profile for a different wallet.");
                      return;
                    }
                    open("restore", next);
                  } catch {
                    say("Check the password, backup and browser storage.");
                  }
                }}
              />
              {vault && (
                <p>{tr("Use a new browser profile for a different wallet.")}</p>
              )}
            </div>
          )}
          {page === "new" && (
            <>
              <h2>{tr("Create wallet")}</h2>
              <p>
                {tr(
                  "Test tokens only. Keep your password and backup separately. Neither can be recovered for you.",
                )}
              </p>
            </>
          )}
          {page === "backup" && (
            <p>
              {tr(
                "Save your encrypted backup, then unlock with your password.",
              )}
            </p>
          )}
          {page === "unlock" && <h2>{tr("Unlock wallet")}</h2>}
          {page === "restore" && <h2>{tr("Restore backup")}</h2>}
          {page === "sign" && ask && (
            <>
              <h2>{tr("Confirm in wallet")}</h2>
              <div className="vaultSummary">
                <strong>
                  {ask.review.permission && tr("Token approval") + " · "}
                  {ask.review.summary}
                </strong>
                <small>{tr("To")}</small>
                <code>{ask.review.to}</code>
                <small>{tr("Network fee")} · MAX</small>
                <b>{ask.review.fee} tQMS</b>
              </div>
            </>
          )}
          {page === "pass" && (
            <p>
              {tr(
                "Use a device passkey for future approvals. Keep your password and backup.",
              )}
            </p>
          )}
          {(page === "manage" || page === "sign") && (
            <div className="vaultSession">
              <span>
                {ready ? tr("Unlocked") : tr("Locked")}
                {ready && (
                  <b>
                    {" "}
                    · {String(Math.floor(seconds / 60)).padStart(2, "0")}:
                    {String(seconds % 60).padStart(2, "0")}
                  </b>
                )}
              </span>
              {ready && (
                <button type="button" disabled={busy} onClick={lock}>
                  <LockKeyhole />
                  {tr("Lock now")}
                </button>
              )}
            </div>
          )}
          {page === "change" && <h2>{tr("Change password")}</h2>}
          {page === "changed" && (
            <h2 role="status">{tr("Password changed")}</h2>
          )}
          {(page === "change" || page === "changed") && (
            <p>
              {tr(
                "This change applies only to this browser. Download a new backup. Older backups still use the old password.",
              )}
            </p>
          )}
          {page === "export" && <h2>{tr("Encrypted backup")}</h2>}
          {(page === "manage" || page === "backup" || page === "changed") && (
            <button
              className="outline"
              onClick={
                page === "backup" || page === "changed"
                  ? download
                  : () => open("export", vault)
              }
            >
              <Download />
              {tr("Encrypted backup")}
            </button>
          )}
          {page === "manage" && (
            <>
              <p>
                {tr(
                  "Test tokens only. Keep your password and backup separately. Neither can be recovered for you.",
                )}
              </p>
              <button
                className="outline changePassword"
                onClick={() => open("change", vault)}
              >
                <LockKeyhole />
                {tr("Change password")}
              </button>
              <button
                className="outline removeWallet"
                onClick={() => open("remove", vault)}
              >
                {tr("Remove from this device")}
              </button>
              {!vault?.device && (
                <button className="primary" onClick={() => open("pass", vault)}>
                  <Fingerprint />
                  {tr("Enable passkey")}
                </button>
              )}
            </>
          )}
          {page &&
            page !== "menu" &&
            page !== "manage" &&
            page !== "changed" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
                autoComplete="off"
              >
                <fieldset disabled={busy}>
                  {page === "remove" && (
                    <label className="consent">
                      <input
                        type="checkbox"
                        checked={saved}
                        onChange={(e) => save(e.target.checked)}
                      />
                      {tr("I have saved my encrypted backup.")}
                    </label>
                  )}
                  {!quick &&
                    (page === "change"
                      ? [password, nextPassword, confirm]
                      : page === "new"
                        ? [password, confirm]
                        : [password]
                    ).map((field, i) => {
                      const label = tr(
                        page === "change"
                          ? [
                              "Current password",
                              "New password",
                              "Repeat password",
                            ][i]
                          : i
                            ? "Repeat password"
                            : "Wallet password",
                      );
                      const action = tr(
                        visible[i] ? "Hide password" : "Show password",
                      );
                      return (
                        <div className="passwordGroup" key={i}>
                          <label htmlFor={"vault-password-" + i}>{label}</label>
                          <div className="passwordBox">
                            <input
                              id={"vault-password-" + i}
                              type={visible[i] ? "text" : "password"}
                              autoComplete={
                                page === "new" || (page === "change" && i > 0)
                                  ? "new-password"
                                  : "current-password"
                              }
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                              required
                              ref={field}
                              maxLength={256}
                              aria-describedby={
                                (page === "new" && !i) ||
                                (page === "change" && i === 1)
                                  ? "vault-min"
                                  : undefined
                              }
                            />
                            <button
                              type="button"
                              aria-label={action + " · " + label}
                              title={action}
                              onClick={() =>
                                setVisible((prev) =>
                                  prev.map((v, k) => (k === i ? !v : v)),
                                )
                              }
                            >
                              {visible[i] ? <EyeOff /> : <Eye />}
                            </button>
                          </div>
                          {((page === "new" && !i) ||
                            (page === "change" && i === 1)) && (
                            <small id="vault-min">
                              {tr("At least 12 characters")}
                            </small>
                          )}
                        </div>
                      );
                    })}
                  <button
                    className="primary"
                    disabled={
                      (page === "backup" || page === "remove") && !saved
                    }
                  >
                    {busy
                      ? tr("Please wait…")
                      : tr(
                          page === "remove"
                            ? "Remove from this device"
                            : page === "new"
                              ? "Create wallet"
                              : page === "change"
                                ? "Change password"
                                : page === "export"
                                  ? "Encrypted backup"
                                  : page === "pass"
                                    ? "Enable passkey"
                                    : page === "sign"
                                      ? "Sign and send"
                                      : "Unlock wallet",
                        )}{" "}
                    <ArrowRight />
                  </button>
                  {!quick && unlock && vault?.device && (
                    <button
                      type="button"
                      className="outline"
                      onClick={() => submit(true)}
                    >
                      <Fingerprint />
                      {tr("Use passkey")}
                    </button>
                  )}
                </fieldset>
              </form>
            )}
        </>
      )}
      {error && <p role="alert">{tr(error)}</p>}
    </dialog>
  );
}
