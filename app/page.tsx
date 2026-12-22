"use client";
import Receipt from "./Receipt";
import QmsMark from "./QmsMark";
import Wordmark from "./Wordmark";
import { useState, useRef, useEffect } from "react";
import {
  ArrowDown,
  ArrowUpRight as Outbound,
  CircleAlert,
  LogOut,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Eye,
  EyeOff,
  Moon,
  Sun,
  Copy,
  Link2,
  Users,
  ScanLine,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Download,
  Grid2x2,
  Plus,
  X,
  Trash2,
  Pencil,
  CheckCircle2,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { formatEther, parseEther } from "ethers";
import {
  Tx,
  demo,
  short,
  read,
  save,
  connect,
  chain,
  rpc,
  switchNetwork,
  addNetwork,
  check,
  request,
  address,
  payment,
  units,
  explorer,
  verify,
  historyPage,
  receipt,
  download,
} from "./payments";
import Activity, { date, display } from "./Activity";
function Scanner({ read }: { read: (s: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, set] = useState("");
  useEffect(() => {
    let done = false,
      stream: MediaStream | undefined,
      id = 0;
    async function scan() {
      const { default: decode } = await import("jsqr");
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (done) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const v = video.current!,
        c = document.createElement("canvas"),
        g = c.getContext("2d", { willReadFrequently: true })!;
      v.srcObject = stream;
      await v.play();
      function frame() {
        if (done) return;
        c.width = 640;
        c.height = (640 * v.videoHeight) / v.videoWidth;
        g.drawImage(v, 0, 0, c.width, c.height);
        const code = decode(
          g.getImageData(0, 0, c.width, c.height).data,
          c.width,
          c.height,
        );
        if (code) read(code.data);
        else id = window.setTimeout(frame, 180);
      }
      frame();
    }
    scan().catch(() =>
      set("Camera unavailable. Allow camera access or paste the address."),
    );
    return () => {
      done = true;
      clearTimeout(id);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  return error ? <p>{error}</p> : <video muted playsInline ref={video} />;
}
type Contact = { name: string; addr: string };
export default function Home() {
  const [account, setAccount] = useState(
      demo ? address("0x71f2" + "a".repeat(32) + "8a42") : "",
    ),
    [dark, setDark] = useState(false),
    [key, restart] = useState(0);
  useEffect(() => {
    const sync = () => {
      let on = document.documentElement.dataset.theme === "dark";
      try {
        on = window.localStorage.getItem("qs-theme") === "true";
      } catch {}
      document.documentElement.dataset.theme = on ? "dark" : "light";
      setDark(on);
    };
    sync();
    const changed = (e: StorageEvent) => {
      if (e.key === "qs-theme" || e.key === null) sync();
    };
    window.addEventListener("pageshow", sync);
    window.addEventListener("storage", changed);
    return () => {
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("storage", changed);
    };
  }, []);
  useEffect(() => {
    const w = (window as any).ethereum;
    function reset() {
      setAccount("");
      restart((k) => k + 1);
    }
    function network() {
      if (account) reset();
    }
    w?.on?.("accountsChanged", network);
    w?.on?.("chainChanged", network);
    w?.on?.("disconnect", reset);
    return () => {
      w?.removeListener?.("accountsChanged", network);
      w?.removeListener?.("chainChanged", network);
      w?.removeListener?.("disconnect", reset);
    };
  }, [account]);
  return (
    <div className={dark ? "app dark" : "app"}>
      <Dashboard
        key={key}
        account={account}
        login={(a) => {
          setAccount(a);
          if (!a) restart((k) => k + 1);
        }}
        theme={
          <button
            title="Switch theme"
            onClick={() => {
              document.documentElement.dataset.theme = dark ? "light" : "dark";
              try {
                window.localStorage.setItem("qs-theme", String(!dark));
              } catch {}
              setDark(!dark);
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        }
      />
    </div>
  );
}
function Dashboard({
  account,
  login,
  theme,
}: {
  account: string;
  login: (s: string) => void;
  theme: React.ReactNode;
}) {
  const [page, go] = useState("Overview"),
    [modal, show] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const [balance, setBalance] = useState(""),
    [hidden, hide] = useState(false),
    [amount, setAmount] = useState(""),
    [to, setTo] = useState(""),
    [receive, setReceive] = useState(false),
    [fee, setFee] = useState("");
  const [local, setLocal] = useState<Tx[]>([]),
    [remote, setRemote] = useState<Tx[]>([]),
    [cursor, next] = useState(""),
    [notice, note] = useState("Syncing…"),
    [selected, select] = useState(""),
    [pending, watch] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([]),
    [name, setName] = useState(""),
    [addr, setAddr] = useState(""),
    [editing, edit] = useState("");
  const [base, url] = useState(""),
    [tick, refresh] = useState(0);
  const [leaving, leave] = useState(false);
  const [blocked, blockWallet] = useState(false);
  const [uncertain, flag] = useState(false);
  const lock = useRef(false);
  const backdrop = useRef(false);
  function dismiss() {
    if (leaving) return;
    if (busy) {
      say("A wallet request is open. Finish or cancel it in your wallet.");
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      show("");
      return;
    }
    leave(true);
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => {
      show("");
      leave(false);
    }, 190);
    return () => clearTimeout(timer);
  }, [leaving]);
  const dialog = useRef<HTMLDialogElement>(null);
  const localKey = "qs-tx-" + account,
    book = "qs-book-" + account;
  const items = Array.from(
    new Map(
      [...local, ...remote, ...local.filter((t) => t.status !== "Pending")].map(
        (t) => [t.hash, t],
      ),
    ).values(),
  ).sort((a, b) => b.time - a.time);
  const draft = useRef("");
  draft.current = JSON.stringify([to, amount, page, receive, modal]);
  const detail = items.find((t) => t.hash === selected);
  function decode(s: string) {
    try {
      const p = payment(s.trim());
      setTo(p.to);
      setAmount(p.amount);
      setFee("");
      say("Check the recipient and amount before sending.");
    } catch {
      setTo("");
      setAmount("");
      setFee("");
      say("Invalid QMS address or payment request.");
    }
  }
  useEffect(() => {
    url(location.origin + location.pathname);
    if (!demo && location.search) decode(location.href);
    else if (!demo && location.hash === "#wallet") {
      history.replaceState(null, "", location.pathname);
      show("Connect wallet");
    }
  }, []);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [modal]);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => say(""), 5000);
    return () => clearTimeout(id);
  }, [msg]);
  useEffect(() => {
    if (!account || blocked) return;
    setContacts(read(book, []));
    const old = read<any[]>("qsendra", [])
      .filter((t) => t.from === account)
      .map((t) => ({ ...t, time: 0, fee: "", status: "Pending" as const }));
    const saved = read<Tx[]>(localKey, old);
    setLocal((prev) => (prev.length > saved.length ? prev : saved));
    let alive = true,
      running = false;
    async function sync() {
      if (running) return;
      running = true;
      try {
        await check(account);
        const b = await request("eth_getBalance", [account, "latest"]);
        if (alive) setBalance(formatEther(b));
        const rows = read<Tx[]>(
          localKey,
          local.length > saved.length ? local : saved,
        );
        const queue = rows.filter((t) => t.status === "Pending").slice(0, 6);
        for (const t of queue) {
          const verified = await verify(t).catch(() => t);
          if (!alive) return;
          if (verified.status !== "Pending")
            setLocal((prev) => {
              const updated = prev.map((r) =>
                r.hash === verified.hash ? verified : r,
              );
              save(localKey, updated);
              return updated;
            });
        }
      } catch (e: any) {
        if (alive && Number(e?.code) === 4100) blockWallet(true);
        if (alive) setBalance("");
      } finally {
        running = false;
      }
    }
    sync();
    const id = setInterval(sync, 12000);
    let older = false,
      fetching = false;
    function updateHistory() {
      if (fetching || !alive) return;
      fetching = true;
      historyPage(account, "")
        .then((r) => {
          if (alive) {
            setRemote((prev) =>
              older
                ? Array.from(
                    new Map(
                      [...prev, ...r.rows].map((row) => [row.hash, row]),
                    ).values(),
                  )
                : r.rows,
            );
            if (!older) next(r.cursor);
            older = true;
            note(
              r.cursor
                ? "Recent QMS transfers · More available"
                : "QMS transfers · Explorer",
            );
          }
        })
        .catch(() => {
          if (alive) note("Explorer unavailable · Showing saved results");
        })
        .finally(() => {
          fetching = false;
        });
    }
    updateHistory();
    const polling = setInterval(() => {
      if (!document.hidden) updateHistory();
    }, 20000);
    window.addEventListener("focus", updateHistory);
    return () => {
      alive = false;
      clearInterval(id);
      clearInterval(polling);
      window.removeEventListener("focus", updateHistory);
    };
  }, [account, tick, blocked]);
  useEffect(() => {
    if (!pending) return;
    const t = items.find((x) => x.hash === pending);
    if (t && t.status !== "Pending") {
      watch("");
      if (selected === pending && modal === "Transaction details")
        show(
          t.status === "Confirmed"
            ? demo
              ? "Simulation complete"
              : "Transfer successful"
            : "Transfer failed",
        );
      else say("Transfer " + t.status.toLowerCase());
    }
  }, [items, pending, selected, modal]);
  async function run(fn: () => Promise<void>) {
    if (lock.current || leaving) return;
    lock.current = true;
    wait(true);
    say("");
    try {
      await fn();
    } catch (e: any) {
      if (
        Number(e?.code) === 4100 ||
        /not been authorized/i.test(e?.message || "")
      ) {
        blockWallet(true);
        show("Access denied");
        return;
      }
      if (Number(e?.code) === -32002) {
        say("A request is already open in your wallet.");
        return;
      }
      say(
        Number(e.code) === 4001
          ? "Request cancelled."
          : e.shortMessage || e.message?.slice(0, 145) || "Please try again.",
      );
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function copy(s: string) {
    run(async () => {
      await navigator.clipboard.writeText(s);
      say("Copied to clipboard");
    });
  }
  function tab(v: boolean) {
    setReceive(v);
    setAmount("");
    setFee("");
    go("Overview");
  }
  function open(t: Tx) {
    select(t.hash);
    show("Transaction details");
  }
  const [candidate, setCandidate] = useState("");
  async function authorize() {
    let chosen = candidate;
    if (modal === "Connect wallet") {
      chosen = await connect();
      setCandidate(chosen);
    } else if (modal === "Switch network") {
      try {
        await switchNetwork();
      } catch (e: any) {
        if (e.code !== 4902) throw e;
        show("Add network");
        return;
      }
    } else if (modal === "Add network") {
      await addNetwork();
    } else return;
    if ((await request("eth_chainId")) !== chain) {
      show("Switch network");
      return;
    }
    await check(chosen);
    show("");
    login(chosen);
  }
  async function send() {
    if (blocked) {
      show("Access denied");
      return;
    }
    if (!account) {
      show("Connect wallet");
      return;
    }
    if (blocked) {
      show("Access denied");
      return;
    }
    if (uncertain) {
      show("Check wallet activity");
      return;
    }
    const snapshot = draft.current;
    await check(account);
    const recipient = address(to),
      value = units(amount);
    if (recipient === account) throw Error("Choose a different recipient.");
    const tx = {
      from: account,
      to: recipient,
      value: "0x" + value.toString(16),
    };
    if (
      items.some(
        (t) =>
          t.status === "Pending" &&
          t.from === account &&
          t.to === recipient &&
          units(t.amount) === value,
      )
    )
      throw Error(
        "An identical transfer is pending. Check Activity before sending again.",
      );
    if (!modal) {
      const cost =
        BigInt(await request("eth_estimateGas", [tx])) *
        BigInt(await request("eth_gasPrice"));
      if (
        value + cost >
        BigInt(await request("eth_getBalance", [account, "latest"]))
      )
        throw Error("Insufficient balance for amount and network fee.");
      if (snapshot !== draft.current)
        throw Error("Details changed. Review again.");
      setFee(formatEther(cost));
      show("Review transfer");
      return;
    }
    if (modal !== "Review transfer" || snapshot !== draft.current)
      throw Error("Review your transfer again.");
    await check(account);
    if (snapshot !== draft.current) throw Error("Review again.");
    let hash: string;
    try {
      hash = await request("eth_sendTransaction", [{ ...tx, chainId: chain }]);
      if (!/^0x[0-9a-f]{64}$/i.test(hash))
        throw Error("Missing transaction hash");
    } catch (e: any) {
      if (
        [4001, 4100, -32002].includes(Number(e?.code)) ||
        /not been authorized/i.test(e?.message || "")
      )
        throw e;
      flag(true);
      show("Check wallet activity");
      return;
    }
    const row: Tx = {
      ...tx,
      hash,
      amount,
      time: Date.now(),
      fee: "",
      status: "Pending",
    };
    const updated = [row, ...local];
    if (!save(localKey, updated))
      say("Local storage unavailable. Save the transaction hash.");
    setLocal(updated);
    watch(hash);
    open(row);
    setAmount("");
    setTo("");
    setFee("");
    refresh((t) => t + 1);
  }
  const [receiveAmount, setReceiveAmount] = useState("");
  const link =
    base +
    "?to=" +
    account +
    (receiveAmount ? "&amount=" + encodeURIComponent(receiveAmount) : "");
  let valid = true;
  try {
    if (receiveAmount) units(receiveAmount);
  } catch {
    valid = false;
  }
  function contact(c?: Contact) {
    setAddr(c?.addr || "");
    edit(c?.addr || "");
    setName(c?.name || "");
    show(c ? "Edit contact" : "Add contact");
  }
  function storeContacts(list: Contact[]) {
    if (!save(book, list)) throw Error("Browser storage unavailable.");
    setContacts(list);
    show("");
  }
  const primary = account ? "Review transfer" : "Connect wallet";
  const requestPanel = (
    <div className="request">
      <label>
        Amount (optional)
        <input
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="decimal"
          maxLength={60}
          placeholder="0.00"
          value={receiveAmount}
          onChange={(e) => setReceiveAmount(e.target.value.replace(",", "."))}
        />
      </label>
      {!account ? (
        <button className="primary" disabled={busy} onClick={() => run(send)}>
          Connect wallet
        </button>
      ) : valid ? (
        <>
          {demo && <small>Preview only · No payment possible</small>}
          <QRCodeSVG
            className="qr"
            marginSize={4}
            size={180}
            value={
              !demo && modal === "My QR code" && !receiveAmount ? account : link
            }
          />
          <button onClick={() => copy(account)}>
            {short(account)} <Copy />
          </button>
          <button className="primary" onClick={() => copy(link)}>
            <Link2 />
            Copy payment link
          </button>
          <button
            onClick={() =>
              download(
                "Qsendra.svg",
                new XMLSerializer().serializeToString(
                  document.querySelector("dialog[open] .qr") ||
                    document.querySelector(".qr")!,
                ),
                "image/svg+xml",
              )
            }
          >
            <Download />
            Save QR
          </button>
        </>
      ) : (
        <p>Enter a positive QMS amount.</p>
      )}
    </div>
  );
  const message = msg && (
    <div role="status" className="toast">
      {msg}
    </div>
  );
  return (
    <div className="wrap">
      <div className="modeBar">
        <div className="modeTabs" role="group" aria-label="Payment mode">
          {demo ? (
            <strong aria-current="page">Simulation</strong>
          ) : (
            <a href="/demo.html">Simulation</a>
          )}
          {demo ? (
            <a
              className="switchWallet"
              href={
                location.protocol === "file:"
                  ? "https://qsendra.vercel.app/"
                  : "/"
              }
            >
              QMS Testnet
            </a>
          ) : (
            <strong aria-current="page">QMS Testnet</strong>
          )}
        </div>
        {demo && (
          <a
            className="walletEntry"
            href={
              location.protocol === "file:"
                ? "https://qsendra.vercel.app/#wallet"
                : "/#wallet"
            }
          >
            Connect wallet <ArrowRight />
          </a>
        )}
        {!demo && (
          <span>
            {account ? "Wallet connected" : "Simulation requires no wallet"}
          </span>
        )}
      </div>
      <header>
        <button
          className="logo"
          aria-label="Qsendra"
          onClick={() => go("Overview")}
        >
          <Wordmark />
        </button>
        {account && (
          <nav>
            {["Overview", "Activity", "Contacts"].map((n) => (
              <button
                className={page === n ? "active" : ""}
                key={n}
                onClick={() => go(n)}
              >
                {n}
              </button>
            ))}
          </nav>
        )}
        <div className="flex">
          <span className="network Confirmed">
            {demo ? "Simulation" : "QMS Testnet"}
          </span>
          {theme}
          <button
            className="account"
            disabled={busy}
            onClick={() => (account ? show("Wallet") : run(send))}
          >
            {account ? (
              <>
                <QmsMark />
                {short(account)}
                <ChevronDown />
              </>
            ) : (
              "Connect wallet"
            )}
          </button>
        </div>
      </header>
      <main>
        {demo && page === "Overview" && (
          <div className="guide">
            <div>
              <strong>Try a payment</strong>
              <p>
                Use the sample details, review the total, then simulate the
                transfer.
              </p>
            </div>
            <button
              className="outline"
              onClick={() => {
                tab(false);
                setAmount("0.01");
                setTo(address("0x" + "3".repeat(40)));
              }}
            >
              Fill sample <ArrowRight />
            </button>
          </div>
        )}
        {blocked && (
          <p role="alert">
            Wallet access denied. Transfers paused. Disconnect and stop if you
            see a security warning.
          </p>
        )}
        {page === "Overview" && (
          <div className="grid">
            {account ? (
              <section style={{ alignSelf: "start" }}>
                <div className="card">
                  <svg viewBox="0 0 400 400" aria-hidden>
                    {Array.from({ length: 86 }, (_, i) => (
                      <ellipse
                        key={i}
                        cx={268 - i * 0.62}
                        cy={200}
                        rx={177 - i * 0.6}
                        ry={55 + i * 1.1}
                        transform={"rotate(" + i * 2.1 + " 235 200)"}
                      />
                    ))}
                  </svg>
                  <i />
                  <button onClick={() => hide(!hidden)}>
                    Available balance {hidden ? <EyeOff /> : <Eye />}
                  </button>
                  <div className="money">
                    {hidden
                      ? "••••"
                      : balance
                        ? display(balance).replace(
                            /(\.\d{2}\d{0,5})\d+$/,
                            "$1…",
                          )
                        : "—"}{" "}
                    <em>QMS</em>
                  </div>
                  <button onClick={() => copy(account)}>
                    {short(account)}
                    <Copy />
                  </button>
                </div>
                <div className="actions">
                  <button
                    onClick={() => {
                      setReceiveAmount("");
                      show("My QR code");
                    }}
                  >
                    <Grid2x2 />
                    My QR code
                  </button>
                  <button
                    onClick={() => {
                      setReceiveAmount("");
                      show("Payment link");
                    }}
                  >
                    <Link2 />
                    Payment link
                  </button>
                  <button onClick={() => go("Contacts")}>
                    <Users />
                    Contacts
                  </button>
                </div>
              </section>
            ) : (
              <section className="hero">
                <small className="Confirmed">QMS Testnet</small>
                <h1>
                  Send freely.
                  <br />
                  Settle on-chain.
                </h1>
                <p>
                  Send and receive QMS with a wallet address, payment link, or
                  QR code.
                </p>
                <a className="demoCTA" href="/demo.html">
                  Explore demo <ArrowRight />
                </a>
                <small className="demoNote">
                  No wallet required · Sample data only
                </small>
              </section>
            )}
            <section className="transfer">
              <div className="tabs">
                <button
                  className={!receive ? "active" : ""}
                  onClick={() => tab(false)}
                >
                  Send
                </button>
                <button
                  className={receive ? "active" : ""}
                  onClick={() => tab(true)}
                >
                  Receive
                </button>
              </div>
              {receive ? (
                requestPanel
              ) : (
                <>
                  <label htmlFor="amount">Amount</label>
                  <div className="field amount">
                    <input
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      id="amount"
                      inputMode="decimal"
                      placeholder="0.00"
                      maxLength={60}
                      value={amount}
                      onChange={(e) => {
                        setAmount(e.target.value.replace(",", "."));
                        setFee("");
                      }}
                    />
                    QMS
                  </div>
                  <label htmlFor="recipient">Recipient</label>
                  <div className="field">
                    <input
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      id="recipient"
                      placeholder="Wallet address"
                      value={to}
                      onChange={(e) => {
                        const s = e.target.value.trim();
                        if (/^https?:/.test(s)) decode(s);
                        else setTo(s);
                        setFee("");
                      }}
                    />
                    <button
                      onClick={() =>
                        run(async () =>
                          decode(await navigator.clipboard.readText()),
                        )
                      }
                    >
                      Paste
                    </button>
                    <button
                      hidden={demo}
                      style={demo ? { display: "none" } : undefined}
                      title="Scan QR"
                      onClick={() => show("Scan QR code")}
                    >
                      <ScanLine />
                    </button>
                  </div>
                  <div className="line">
                    <span>Network fee</span>
                    {fee || "—"} QMS
                  </div>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => run(send)}
                  >
                    {busy ? "Please wait…" : primary}
                    <ArrowRight />
                  </button>
                </>
              )}
            </section>
          </div>
        )}
        {account && page !== "Contacts" && (
          <Activity
            key={page}
            compact={page === "Overview"}
            account={account}
            items={items}
            open={open}
            all={() => go("Activity")}
            notice={demo ? "Saved until reload" : notice}
            more={
              !cursor || busy
                ? undefined
                : () =>
                    run(async () => {
                      const r = await historyPage(account, cursor);
                      setRemote([...remote, ...r.rows]);
                      next(r.cursor);
                      note(
                        r.cursor
                          ? "More available"
                          : "QMS transfers · Explorer",
                      );
                    })
            }
          />
        )}
        {page === "Contacts" && (
          <section>
            <div className="line">
              <h1>Contacts</h1>
              <button className="outline" onClick={() => contact()}>
                <Plus />
                Add contact
              </button>
            </div>
            <p>
              {demo ? "In this session for" : "Saved on this device for"}{" "}
              {short(account)}.
            </p>
            {contacts.map((c) => (
              <div className="person" key={c.addr}>
                <strong>{c.name}</strong>
                <button onClick={() => copy(c.addr)}>
                  {short(c.addr)}
                  <Copy />
                </button>
                <button title="Edit contact" onClick={() => contact(c)}>
                  <Pencil />
                </button>
                <button
                  className="blue"
                  onClick={() => {
                    tab(false);
                    setTo(c.addr);
                  }}
                >
                  Send <ArrowUpRight />
                </button>
              </div>
            ))}
          </section>
        )}
      </main>
      <footer>
        <span>Qsendra · {demo ? "Simulation" : "Testnet only"}</span>
        {!demo && (
          <>
            <a href="/about">About</a>
            <a href="/security">Security</a>
            <a href="/privacy">Privacy</a>
            <a href="/docs">Docs</a>
            <a href="/roadmap">Roadmap</a>
            <a href="https://github.com/fuatacarfa/qsendra">GitHub</a>
          </>
        )}
        {demo && (
          <button onClick={() => location.reload()}>Restart demo</button>
        )}
        {account && (
          <button onClick={() => refresh((x) => x + 1)}>Refresh</button>
        )}
        {!demo && (
          <>
            <a href="https://faucet.testnet.qms.finance" target="_blank">
              Faucet ↗
            </a>
            <a href={explorer} target="_blank">
              Explorer ↗
            </a>
          </>
        )}
      </footer>
      {!modal && message}
      <dialog
        ref={dialog}
        aria-label={modal}
        className={leaving ? "leaving" : ""}
        onPointerDown={(e) => {
          backdrop.current =
            e.target === e.currentTarget &&
            e.clientX < e.currentTarget.getBoundingClientRect().left;
        }}
        onClick={(e) => {
          if (
            backdrop.current &&
            e.target === e.currentTarget &&
            e.clientX < e.currentTarget.getBoundingClientRect().left
          )
            dismiss();
          backdrop.current = false;
        }}
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
      >
        <div className="line">
          <h2>{modal}</h2>
          <button
            aria-label="Close"
            title="Close"
            disabled={busy}
            onClick={dismiss}
          >
            <X />
          </button>
        </div>
        {modal === "Access denied" || modal === "Check wallet activity" ? (
          <section className="stop">
            <CircleAlert />
            <h3>
              {blocked ? "Wallet permission denied" : "Transfer status unknown"}
            </h3>
            <p>
              {blocked
                ? "Your wallet did not authorize this request. Qsendra has paused wallet actions. If a phishing warning appeared, stop and contact MetaMask Support."
                : "No reliable confirmation was received. Check your wallet history and the explorer. Do not resend this payment."}
            </p>
            <a
              href={explorer + "/address/" + account}
              target="_blank"
              rel="noreferrer"
            >
              {account ? "View on explorer ↗" : ""}
            </a>
            <button
              className="outline"
              onClick={() => (demo ? location.reload() : login(""))}
            >
              {demo ? "Reset demo" : "Disconnect"}
            </button>
          </section>
        ) : modal === "Wallet" ? (
          <div className="walletPanel">
            <div className="card walletCard">
              <svg viewBox="0 0 400 400" aria-hidden>
                {Array.from({ length: 68 }, (_, i) => (
                  <ellipse
                    key={i}
                    cx={245 - i * 0.45}
                    cy={200}
                    rx={162}
                    ry={44 + i * 1.3}
                    transform={"rotate(" + i * 2.6 + " 240 200)"}
                  />
                ))}
              </svg>
              <i />
              <button onClick={() => hide(!hidden)}>
                Available balance {hidden ? <EyeOff /> : <Eye />}
              </button>
              <div className="money">
                {hidden ? "••••" : balance ? display(balance) : "—"}{" "}
                <em>QMS</em>
              </div>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await check(account);
                    setBalance(
                      formatEther(
                        await request("eth_getBalance", [account, "latest"]),
                      ),
                    );
                    say("Balance refreshed");
                  })
                }
              >
                <RefreshCw />
                Refresh balance
              </button>
            </div>
            <div className="line walletStatus">
              <span className="Confirmed">QMS Testnet</span>
              <small>Chain ID 19480</small>
            </div>
            <div className="walletShortcuts">
              <button
                onClick={() => {
                  tab(false);
                  dismiss();
                }}
              >
                <Outbound />
                Send
              </button>
              <button
                onClick={() => {
                  tab(true);
                  dismiss();
                }}
              >
                <ArrowDown />
                Receive
              </button>
              <button
                onClick={() => {
                  setReceiveAmount("");
                  show("Payment link");
                }}
              >
                <Link2 />
                Link
              </button>
            </div>
            <div className="walletAddress">
              <QRCodeSVG
                value={
                  demo ? "https://qsendra.invalid/?to=" + account : account
                }
                marginSize={4}
                size={128}
                className="identityQR"
                title="Wallet address"
              />
              <div>
                <small>Wallet address</small>
                <code>{account}</code>
                <button className="blue" onClick={() => copy(account)}>
                  <Copy />
                  Copy address
                </button>
              </div>
            </div>
            {!demo && (
              <a
                className="outline"
                href={explorer + "/address/" + account}
                target="_blank"
                rel="noopener noreferrer"
              >
                View on explorer <ExternalLink />
              </a>
            )}
            <p>
              <ShieldCheck />
              {demo
                ? "Sample address only. Never send assets to it."
                : "Test tokens only. Disconnect ends this session. Manage site permissions in your wallet."}
            </p>
            <button
              className="endSession"
              onClick={() => (demo ? location.reload() : login(""))}
            >
              <LogOut />
              {demo ? "Reset demo" : "Disconnect"}
            </button>
          </div>
        ) : modal === "Connect wallet" ? (
          <div className="permissions">
            <aside className="walletNotice">
              <strong>Wallet Security Notice</strong>
              <p>
                For your safety, please avoid connecting your wallet while the
                MetaMask security warning remains active.
              </p>
              <a className="blue" href="/demo.html">
                Use Simulation
              </a>
            </aside>
            <strong>QMS Testnet only</strong>
            <h3>What you share</h3>
            <p>
              Qsendra requests your selected public address and reads your
              network and balance. QMS Explorer receives the address to show
              activity.
            </p>
            <p>
              Contacts and sent transfers stay in this browser. Connecting
              requires no signature or spending approval.
            </p>
            {typeof window !== "undefined" && (window as any).ethereum ? (
              <button
                className="primary"
                disabled={busy}
                onClick={() => run(authorize)}
              >
                Request account access <ArrowRight />
              </button>
            ) : (
              <a
                className="blue"
                href="https://metamask.io/download/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Get MetaMask ↗
              </a>
            )}
          </div>
        ) : modal === "Switch network" || modal === "Add network" ? (
          <div className="permissions">
            <strong>{short(candidate)}</strong>
            <p>
              Continue only with QMS Testnet. Check the network details in your
              wallet.
            </p>
            <dl>
              <dt>Chain ID</dt>
              <dd>19480</dd>
              <dt>Currency</dt>
              <dd>QMS</dd>
              <dt>RPC</dt>
              <dd>{rpc}</dd>
              <dt>Explorer</dt>
              <dd>{explorer}</dd>
            </dl>
            <button
              disabled={busy}
              className="primary"
              onClick={() => run(authorize)}
            >
              {modal === "Add network"
                ? "Add QMS Testnet"
                : "Switch to QMS Testnet"}
            </button>
          </div>
        ) : modal === "Scan QR code" ? (
          <Scanner
            read={(s) => {
              show("");
              decode(s);
            }}
          />
        ) : modal.includes("contact") ? (
          <>
            <label>
              Name
              <input
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={35}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Wallet address
              <input
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={addr}
                onChange={(e) => setAddr(e.target.value.trim())}
              />
            </label>
            <button
              className="primary"
              onClick={() =>
                run(async () => {
                  const a = address(addr);
                  if (
                    !name.trim() ||
                    contacts.some((c) => c.addr === a && a !== editing)
                  )
                    throw Error("Enter a name and a unique address.");
                  storeContacts([
                    ...contacts.filter((c) => c.addr !== editing),
                    { name: name.trim(), addr: a },
                  ]);
                })
              }
            >
              Save contact
            </button>
            {editing && (
              <button
                onClick={() => {
                  if (confirm("Remove this contact?"))
                    run(async () =>
                      storeContacts(contacts.filter((c) => c.addr !== editing)),
                    );
                }}
              >
                <Trash2 />
                Remove
              </button>
            )}
          </>
        ) : modal === "Payment link" || modal === "My QR code" ? (
          requestPanel
        ) : modal === "Review transfer" ? (
          <div className="review">
            <div className="reviewHero">
              <span className="Confirmed">QMS Testnet</span>
              <small>You're sending</small>
              <strong>
                {amount} <em>QMS</em>
              </strong>
            </div>
            <div className="route">
              {[account, address(to)].map((a, i) => (
                <div key={a}>
                  <span className="avatar" aria-hidden>
                    {a.slice(2, 4)}
                  </span>
                  <div>
                    <small>{i ? "To · Recipient" : "From · Your wallet"}</small>
                    <code>{a}</code>
                  </div>
                  <button
                    aria-label={i ? "Copy recipient" : "Copy sender"}
                    onClick={() => copy(a)}
                  >
                    <Copy />
                  </button>
                </div>
              ))}
            </div>
            <div className="summary">
              <div className="line">
                <small>Estimated fee</small>
                <span>{fee} QMS</span>
              </div>
              <div className="line">
                <strong>Estimated total</strong>
                <strong>
                  {formatEther(units(amount) + parseEther(fee))} QMS
                </strong>
              </div>
            </div>
            <div className="reviewBottom">
              <p>
                <ShieldCheck />
                {demo
                  ? "Simulation only. No transaction will be broadcast."
                  : "Verify the full address and amount in your wallet. Cancel if a security warning appears."}
              </p>
              <button
                className="primary"
                disabled={busy || leaving}
                onClick={() => run(send)}
              >
                {busy
                  ? "Waiting for wallet…"
                  : demo
                    ? "Simulate transfer"
                    : "Confirm in wallet"}
                <ArrowRight />
              </button>
              <button className="edit" disabled={busy} onClick={dismiss}>
                Edit transfer
              </button>
            </div>
          </div>
        ) : (
          detail && (
            <>
              <h1>
                {detail.status === "Failed"
                  ? ""
                  : detail.from === account
                    ? "−"
                    : "+"}
                {display(detail.amount)} QMS
              </h1>
              <span className={detail.status}>
                {detail.status === "Confirmed" && <CheckCircle2 />}
                {detail.status}
              </span>
              <dl>
                {[
                  ["Network", "QMS Testnet"],
                  [
                    "Date",
                    detail.time ? date(detail.time) + " UTC" : "Unknown",
                  ],
                  ["From", detail.from],
                  ["To", detail.to],
                  ["Network fee", (detail.fee || "—") + " QMS"],
                  ["Transaction hash", detail.hash],
                ].map(([k, v]) => (
                  <div className="line" key={k}>
                    <dt>{k}</dt>
                    <dd>
                      {v.startsWith("0x") ? (
                        <button title={v} onClick={() => copy(v)}>
                          {short(v)}
                          <Copy />
                        </button>
                      ) : (
                        v
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              {detail.status === "Confirmed" && (
                <>
                  <Receipt key={detail.hash} t={detail} />
                  <details className="receiptText" key={detail.hash}>
                    <summary>View or copy receipt</summary>
                    <pre>{receipt(detail)}</pre>
                    <button onClick={() => copy(receipt(detail))}>
                      <Copy /> Copy receipt
                    </button>
                  </details>
                </>
              )}
              {!demo && (
                <a
                  className="blue"
                  href={explorer + "/tx/" + detail.hash}
                  target="_blank"
                >
                  View on explorer ↗
                </a>
              )}
            </>
          )
        )}
        {modal && message}
      </dialog>
    </div>
  );
}
