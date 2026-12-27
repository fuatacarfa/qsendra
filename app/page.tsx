"use client";
import {localNumbers} from "./locales";
import {currentView,isMarket,navigate,paths,primary as mainTabs,type View} from "./routes"
import {House,ArrowLeftRight,ContactRound,ChartPie,FileText} from "lucide-react"
import Notices from "./Notices";
import Allowances from "./Allowances";
import { decide } from "./decision";
import MarketProgress from "./MarketProgress";
import Queue from "./Queue";
import Requests from "./Requests";
import { endShared } from "./sharedSession";
import { useBackdrop } from "./useBackdrop";
import { prepare, report, resumeReports } from "./report";
import Language, { useLanguage } from "./Language";
import VaultPanel from "./Vault";
import {
  internal,
  setInternalProvider,
  injected,
  selectWallet,
  type Injected,
} from "./payments";
import { spotPrices, dollars } from "./valuation";
import { reserves } from "./qwap";
import Quantum from "./Quantum";
import Portfolio from "./Portfolio";
import Markets from "./Markets";
import Receipt from "./Receipt";
import {asset,rawAmount,stables,transferData,type Asset} from "./requestAssets"
import {TokenIcon} from "./Markets"
import {read as tokenRead} from "./qwap"
import QmsMark from "./QmsMark";
import Wordmark from "./Wordmark";
import { useState, useRef, useEffect, useLayoutEffect, useMemo } from "react";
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
  ScanLine,
  ArrowRight,
  ArrowUpRight,
  Users,
  ChevronDown,
  Download,
  Grid2x2,
  Plus,
  X,
  Trash2,
  Pencil,
  CheckCircle2,
  Star,
} from "lucide-react";
import QRCard from "./QRCard";
import {feedback} from "./feedback";
import { parseUnits,formatUnits,formatEther, parseEther } from "ethers";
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
      if (done) return;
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
        if (!v.videoWidth || !v.videoHeight || v.readyState < 2) {
          id = window.setTimeout(frame, 180);
          return;
        }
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
    scan().catch(() => {
      stream?.getTracks().forEach((t) => t.stop());
      if (!done)
        set("Camera unavailable. Allow camera access or paste the address.");
    });
    return () => {
      done = true;
      clearTimeout(id);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  const { tr } = useLanguage();
  return error ? (
    <p>{tr(error)}</p>
  ) : (
    <div className="scanFrame">
      <video muted playsInline ref={video} />
      <span aria-hidden="true" />
    </div>
  );
}
type Contact = { name: string; addr: string; favorite?: boolean };
export default function Home() {
  const { tr } = useLanguage();
  useEffect(() => {
    if (demo) return;
    let active = true;
    async function restore() {
      try {
        const saved = sessionStorage.getItem("qs-active");
        if (!saved) return;
        await check(address(saved));
        if (active && sessionStorage.getItem("qs-active") === saved)
          setAccount(saved);
      } catch {
        if (active) forget();
      }
    }
    restore().finally(() => {
      if (active) externalDone(true);
    });
    return () => {
      active = false;
    };
  }, []);
  const [externalReady, externalDone] = useState(demo);
  const [vaultReady, vaultDone] = useState(demo);
  function forget() {
    try {
      selectWallet();
      sessionStorage.removeItem("qs-active");
    } catch {}
  }
  const [account, setAccount] = useState(
      demo ? address("0x71f2" + "a".repeat(32) + "8a42") : "",
    ),
    [dark, setDark] = useState(false),
    [key, restart] = useState(0);
  useLayoutEffect(() => {
    if (account || (externalReady && vaultReady))
      delete document.documentElement.dataset.restoring;
  }, [account, externalReady, vaultReady]);
  useEffect(() => {
    if (!demo) resumeReports();
  }, []);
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
    if (internal) return;
    const w = injected();
    function reset() {
      forget();
      setAccount("");
      restart((k) => k + 1);
    }
    function accounts(list: string[]) {
      if (account && list?.[0]?.toLowerCase() !== account.toLowerCase())
        reset();
    }
    function network(id: string) {
      if (account && id?.toLowerCase() !== chain) reset();
    }
    w?.on?.("accountsChanged", accounts);
    w?.on?.("chainChanged", network);
    w?.on?.("disconnect", reset);
    return () => {
      w?.removeListener?.("accountsChanged", accounts);
      w?.removeListener?.("chainChanged", network);
      w?.removeListener?.("disconnect", reset);
    };
  }, [account]);
  return (
    <div className={dark ? "app dark" : "app"}>
      <Dashboard
        restored={() => vaultDone(true)}
        key={key}
        account={account}
        login={(a) => {
          if (!demo)
            try {
              if (!a) {
                if (internal) endShared();
                setInternalProvider(null);
                const active = injected() as
                  (Injected & { end?: () => void }) | undefined;
                if (active?.end && active !== (window as any).ethereum) {
                  active.end();
                  selectWallet(undefined);
                }
              }
              if (!a || !internal) sessionStorage.removeItem("qs-vault-view");
              if (a && !internal) sessionStorage.setItem("qs-active", a);
              else forget();
            } catch {}
          setAccount(a);
          if (!a) restart((k) => k + 1);
        }}
        theme={
          <button
            className="themeControl"
            title={tr("Switch theme")}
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
  restored,
  account,
  login,
  theme,
}: {
  account: string;
  login: (s: string) => void;
  restored: () => void;
  theme: React.ReactNode;
}) {
  const { tr, lang,localPath } = useLanguage();
  const openVault = () => window.dispatchEvent(new Event("qs-open-vault"));
  const [page, setPage] = useState("Overview"),
    [modal, show] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const [balance, setBalance] = useState(demo ? ((globalThis as any).emptyDemo ? "0" : "1248.50") : ""),
    [hidden, hide] = useState(false),
    [amount, setAmount] = useState(""),
    [to, setTo] = useState(""),
    [choosing, chooseContact] = useState(false),
    [receive, setReceive] = useState(false),
    [fee, setFee] = useState("");
  const [route,setRoute]=useState<View>("Overview")
  function applyRoute(next:View){
    setRoute(next)
    const parent=history.state?.qsParent
    const target=isMarket(next)?(mainTabs.includes(parent)||parent==="Invoices"?parent:"Overview"):next
    setPage(target)
    if(!isMarket(next)){
      chooseContact(false)
      window.scrollTo({top:0,behavior:"instant"})
    }
  }
  function pageLink(next: View) {
    const path = paths[next];
    const href = demo
      ? (location.protocol === "file:" ? location.href.split(/[?#]/)[0] : "/demo") +
        (path === "/" ? "" : "#" + path.slice(1))
      : localPath(path);
    return {
      href,
      onClick(e: React.MouseEvent<HTMLAnchorElement>) {
        if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (msg === "Simulation complete" || msg === "Confirmed") say("");
        go(next);
      },
    };
  }
  function go(next:View){
    navigate(next,demo)
    applyRoute(next)
    if(next==="Overview")setReceive(false)
  }
  useLayoutEffect(()=>{
    if(!account)return
    function restore(){
      applyRoute(currentView(demo))
    }
    restore()
    window.addEventListener("popstate",restore)
    return ()=>window.removeEventListener("popstate",restore)
  },[account])
  useEffect(()=>{
    if(page==="Invoices"){
      const tools=document.querySelector<HTMLDetailsElement>(".invoicePage .billTools")
      if(tools)tools.open=true
    }
  },[page])
  const [receiptHash, offerReceipt] = useState("");
  const [tracking, follow] = useState("");
  const currentProgress = useRef("");
  currentProgress.current = tracking;
  const progressKey = "qs-progress:" + account;
  useEffect(() => {
    follow("");
    if (!account || demo) return;
    try {
      const id = sessionStorage.getItem(progressKey);
      if (!id) return;
      const row = read<Tx[]>("qs-tx-" + account, []).find(
        (t) => t.hash === id || t.previous === id,
      );
      if (
        row?.market &&
        !row.approval &&
        row.status === "Pending" &&
        row.from === account &&
        !row.archived
      )
        follow(id);
      else sessionStorage.removeItem(progressKey);
    } catch {}
  }, [account]);
  const requestedHash = useRef("");
  const [retryTrade, retryMarket] = useState<Tx>();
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
  const [offlineHashes, setOfflineHashes] = useState<Set<string>>(new Set());
  const [networkWarning, setNetworkWarning] = useState("…");
  const [leaving, leave] = useState(false);
  const [approved, approve] = useState(false);
  const [blocked, blockWallet] = useState(false);
  useEffect(() => {
    if (blocked && !demo)
      try {
        sessionStorage.removeItem("qs-active");
      } catch {}
  }, [blocked]);
  const [syncError, setSyncError] = useState(false);
  const [uncertain, flag] = useState(false);
  const lock = useRef(false);
  const backdrop = useBackdrop(dismiss);
  function dismiss() {
    if (leaving) return;
    if (busy && modal === "Connect wallet" && pairing.current) {
      pairing.current.abort();
      show("");
      return;
    }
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
  const sitePath = (path: string) =>
    demo && typeof location !== "undefined" && location.protocol === "file:"
      ? "https://qsendra.vercel.app" + path
      : path.startsWith("/#")?path:localPath(path);
  const dialog = useRef<HTMLDialogElement>(null);
  const [started] = useState(Date.now);
  const localKey = "qs-tx-" + account,
    book = "qs-book-" + account;
  const items = useMemo(() => Array.from(
    new Map(
      [
        ...local,
        ...remote,
        ...local.filter((t) => t.market || t.status !== "Pending"),
      ].map((t) => [t.hash.toLowerCase(), t]),
    ).values(),
  ).sort((a, b) => b.time - a.time), [local, remote]);
  const [sendAsset,setSendAsset]=useState<Asset>("tQMS")
  const [receiveAsset,setReceiveAsset]=useState<Asset>("tQMS")
  const draft = useRef("");
  draft.current = JSON.stringify([account,to,amount,sendAsset,page,receive,modal]);
  const [contactChecked,setContactChecked]=useState(false)
  const [editingAmount,editAmount]=useState(false)
  const [formIssue,issue]=useState(""),[previewFee,previewCost]=useState("")
  const [stableFunds,setStableFunds]=useState("")
  const sending=!!account&&page==="Overview"&&!modal&&!receive
  const fundsText=sendAsset==="tQMS"?balance:stableFunds
  const low="Insufficient tQMS balance"
  const gasError="Insufficient balance for amount and network fee."
  function validAddress(v:string){try{return address(v)}catch{return ""}}
  function inputError(){
    if(!amount)return ""
    try{
      const value=rawAmount(amount,sendAsset)
      if(fundsText&&value>parseAmount(fundsText))return low
      if(balance&&parseEther(balance)<=(sendAsset==="tQMS"?value:BigInt(0)))return gasError
    }catch(e:any){return e.message}
    return ""
  }
  function parseAmount(v:string){return parseUnits(v,sendAsset==="tQMS"?18:6)}
  const invalid=inputError()
  const receiverError=to&&!validAddress(to)?"Enter a valid, nonzero wallet address.":to&&validAddress(to)===account?"Choose a different recipient.":""
  useEffect(()=>{
    let live=true
    setStableFunds("")
    if(sending&&sendAsset!=="tQMS")tokenRead(stables[sendAsset],"balanceOf",[account]).then(([v])=>{if(live)setStableFunds(formatUnits(v,6))}).catch(()=>{})
    return ()=>{live=false}
  },[account,sendAsset,sending,balance])
  async function estimateCost(tx:object){
    const [gas,price]=await Promise.all([request("eth_estimateGas",[tx]),request("eth_gasPrice")])
    return (internal?BigInt(gas)*BigInt(12)/BigInt(10):BigInt(gas))*BigInt(price)
  }
  useEffect(()=>{
    issue("");previewCost("")
    if(!sending||!to||!amount||invalid||receiverError||!fundsText||!balance)return
    let live=true
    const id=setTimeout(async()=>{
      try{
        const v=rawAmount(amount,sendAsset),native=sendAsset==="tQMS"
        const cost=await estimateCost({from:account,to:native?to:stables[sendAsset],value:native?"0x"+v.toString(16):"0x0",...(!native?{data:transferData(to,v)}:{})})
        if(live){previewCost(formatEther(cost));if(cost+(native?v:BigInt(0))>parseEther(balance))issue(gasError)}
      }catch(e){if(live)issue(feedback(e))}
    },450)
    return ()=>{live=false;clearTimeout(id)}
  },[sending,account,to,amount,sendAsset,balance,fundsText,invalid,receiverError])
  async function fillAll(){
    const snapshot=draft.current
    if(sendAsset!=="tQMS"){setAmount(stableFunds);return}
    if(!validAddress(to)||receiverError){document.getElementById("recipient")?.focus();issue(receiverError||"Enter a valid, nonzero wallet address.");return}
    const b=BigInt(await request("eth_getBalance",[account,"latest"]))
    if(snapshot!==draft.current)return
    if(!b){issue(low);return}
    const fee=await estimateCost({from:account,to,value:"0x1"})
    if(snapshot!==draft.current)return
    if(b<=fee){issue(gasError);return}
    setAmount(formatEther(b-fee))
  }
  const detail = items.find((t) => t.hash === selected);
  const [incoming, showLink] = useState<ReturnType<typeof payment>>();
  function decode(s: string) {
    try {
      const p = payment(s.trim());
      setSendAsset(p.token??"tQMS");setTo(p.to);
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
    url(location.origin + "/");
    if (location.search && !(demo && location.search === "?start=empty")) {
      const href = demo
        ? location.origin + location.pathname + location.search
        : location.href;
      try {
        showLink(payment(href));
      } catch {}
      decode(href);
    } else if (!demo && location.hash === "#wallet") {
      history.replaceState(null, "", location.pathname);
      show("Connect wallet");
    }
  }, []);
  useEffect(() => {
    approve(false);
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
    setContacts(
      read<Contact[]>(book, []).sort(
        (a, b) => Number(!!b.favorite) - Number(!!a.favorite),
      ),
    );
    const old = read<any[]>("qsendra", [])
      .filter((t) => t.from === account)
      .map((t) => ({ ...t, time: 0, fee: "", status: "Pending" as const }));
    const saved = read<Tx[]>(localKey, old);
    if (!demo)
      try {
        const key = "qs-market-pending-" + account;
        const s = JSON.parse(sessionStorage.getItem(key) || "null");
        if (s && /^0x[0-9a-f]{64}$/i.test(s.hash)) {
          if (!saved.some((r) => r.hash === s.hash))
            saved.unshift({
              hash: s.hash,
              from: account,
              to: "",
              amount: "0",
              time: Date.now(),
              status: "Pending",
              fee: "",
              legacy: true,
              approval: !!s.approval,
            });
          if (save(localKey, saved)) sessionStorage.removeItem(key);
        }
      } catch {}
    setLocal((prev) => (prev.length > saved.length ? prev : saved));
    let alive = true,
      running = false;
    async function sync() {
      if (running || document.hidden) return;
      running = true;
      try {
        await check(account);
        const b = await request("eth_getBalance", [account, "latest"]);
        if (alive) setBalance(formatEther(b));
        const rows = read<Tx[]>(
          localKey,
          local.length > saved.length ? local : saved,
        );
        const queue = rows.filter((t) => t.status === "Pending");
        if (queue.length > 6)
          queue.push(
            ...queue.splice(
              0,
              (Math.floor(Date.now() / 12000) * 5) % queue.length,
            ),
          );
        const manual = requestedHash.current;
        const index = queue.findIndex((t) => t.hash === manual);
        if (index > 0) queue.unshift(...queue.splice(index, 1));
        let incomplete = false;
        for (const t of queue.slice(0, 6)) {
          const verified = await verify(t, t.hash === manual, (absent) => {
            if (!alive) return;
            setOfflineHashes((prev) => {
              if (prev.has(t.hash) === absent) return prev;
              const next = new Set(prev);
              if (absent) next.add(t.hash);
              else next.delete(t.hash);
              return next;
            });
          }).catch(() => {
            incomplete = true;
            return t;
          });
          if (!alive) return;
          if (verified.status !== "Pending") {
            if (
              verified.status === "Confirmed" &&
              !verified.previous &&
              !verified.cancelled &&
              !verified.archived &&
              verified.time >= started &&
              document.visibilityState === "visible"
            ) {
              verified.observedSeconds = Math.max(
                1,
                Math.round((Date.now() - verified.time) / 1000),
              );
            }
            if (
              !demo &&
              verified.status === "Confirmed" &&
              !verified.cancelled &&
              !verified.approval &&
              !verified.legacy &&
              !verified.market &&
              !verified.cancelling &&
              !verified.archived
            )
              offerReceipt(verified.hash);
            if (
              !demo &&
              (t.market || t.legacy) &&
              !t.approval &&
              currentProgress.current !== t.hash &&
              currentProgress.current !== t.previous
            ) {
              say(
                verified.cancelled
                  ? "Cancelled"
                  : verified.status === "Failed"
                    ? "Failed"
                    : t.approval
                      ? "Approval confirmed. Review the transaction again."
                      : "Confirmed",
              );
              if (
                !t.approval &&
                !verified.cancelled &&
                verified.status === "Confirmed"
              )
                notify(verified.hash);
            }
            setLocal((prev) => {
              const updated = prev.map((r) =>
                r.hash === t.hash ? verified : r,
              );
              save(localKey, updated);
              return updated;
            });
          }
        }
        if (alive && requestedHash.current === manual)
          requestedHash.current = "";
        if (alive) setSyncError(incomplete);
      } catch (e: any) {
        if (alive) setSyncError(true);
        if (alive && Number(e?.code) === 4100) blockWallet(true);
        if (alive) setBalance("");
      } finally {
        running = false;
      }
    }
    sync();
    const id = setInterval(
      sync,
      local.some((t) => t.status === "Pending") ? 5000 : 12000,
    );
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);window.addEventListener("focus",sync);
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
                ? "Recent tQMS transfers · More available"
                : "tQMS transfers · Explorer",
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
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);window.removeEventListener("focus",sync);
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
      else
        say(
          t.status === "Confirmed" ? "Transfer successful" : "Transfer failed",
        );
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
      if ([4900, 4901].includes(Number(e?.code))) {
        say("Wallet changed. Reconnect to QMS Testnet.");
        return;
      }
      if (Number(e?.code) === -32002) {
        say("A request is already open in your wallet.");
        return;
      }
      const reason=feedback(e,e?.shortMessage||e?.message?.slice(0,145)||"Please try again.")
      if(sending&&(fn===send||fn===fillAll)&&Number(e?.code)!==4001){
        issue(reason)
        document.getElementById(!amount||invalid||reason===low||reason===gasError?"amount":"recipient")?.focus()
      }else say(reason)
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
    chooseContact(false);
    setSendAsset("tQMS");
    setAmount("");
    setFee("");
    go("Overview");setReceive(v);
  }
  function open(t: Tx) {
    if (!demo) {
      go("Activity");
      offerReceipt("");
    }
    select(t.hash);
    show("Transaction details");
  }
  const [providers, setProviders] = useState<
    { name: string; provider: Injected; id: string; rank: number }[]
  >([]);
  const [walletId, setWalletId] = useState("");
  const selectedProvider =
    providers.length === 1
      ? providers[0]
      : providers.find((w) => w.id === walletId);
  const [providerReady, providerDetected] = useState(false);
  useEffect(() => {
    if (demo) return;
    // Only consume pre-hydration menu choices, never a permission or signing action.
    const root = document.documentElement;
    const entry = root.dataset.walletEntry;
    delete root.dataset.walletEntry;
    window.dispatchEvent(new Event("qs-wallet-ready"));
    if (entry === "local") openVault();
    if (entry === "external") show("Connect wallet");
  }, []);
  useEffect(() => {
    if (modal !== "Connect wallet") return;
    if (demo) return;
    setProviders([]);
    setWalletId("");
    const announce = (event: Event) => {
      const { info, provider } = (event as CustomEvent).detail || {};
      if (
        typeof info?.name !== "string" ||
        !info.name.trim() ||
        typeof provider?.request !== "function"
      )
        return;
      const name = info.name
        .normalize("NFKC")
        .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 48);
      if (!name) return;
      // A browser extension may announce separate provider wrappers for one wallet.
      // Keep the original provider and use a stable choice key even after late announcements.
      const id = name
        .toLowerCase()
        .replace(/^(metamask|rabby|backpack) wallet$/, "$1");
      const rank = id === "metamask" ? 0 : id === "rabby" ? 1 : 2;
      setProviders((old) => {
        if (
          (old.length >= 12 && rank === 2) ||
          old.some((w) => w.provider === provider || w.id === id)
        )
          return old;
        return [...old, { name, id, provider, rank }].sort(
          (a, b) => a.rank - b.rank,
        );
      });
    };
    window.addEventListener("eip6963:announceProvider", announce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    const detect = () =>
      providerDetected(typeof (window as any).ethereum?.request === "function");
    detect();
    window.addEventListener("ethereum#initialized", detect);
    const timer = setInterval(detect, 500);
    return () => {
      clearInterval(timer);
      window.removeEventListener("eip6963:announceProvider", announce);
      window.removeEventListener("ethereum#initialized", detect);
    };
  }, [modal]);
  const [candidate, setCandidate] = useState("");
  const wcId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
  const [pairUri, displayUri] = useState("");
  const pairing = useRef<AbortController | null>(null);
  useEffect(() => {
    if (modal !== "Connect wallet") displayUri("");
    return () => pairing.current?.abort();
  }, [modal]);
  async function remoteWallet() {
    if (!wcId) return;
    const c = new AbortController();
    pairing.current = c;
    const expiry = setTimeout(() => c.abort(), 120000);
    let remote: (Injected & { end: () => void }) | undefined;
    try {
      const module =
        process.env.QSENDRA_DEMO === "1" ? null : await import("./pair");
      if (!module) return;
      if (c.signal.aborted) return;
      remote = await Promise.race([
        module.pair(
          wcId,
          (uri) => {
            if (!c.signal.aborted && /^wc:[a-f0-9]+@2[?]/i.test(uri))
              displayUri(uri);
          },
          c.signal,
        ),
        new Promise<never>((_, reject) =>
          c.signal.addEventListener(
            "abort",
            () => reject(Error("Request cancelled.")),
            { once: true },
          ),
        ),
      ]);
      if (c.signal.aborted) {
        remote.end();
        return;
      }
      selectWallet(remote);
      const chosen = await connect();
      await check(chosen);
      if (!c.signal.aborted) {
        show("");
        login(chosen);
      } else {
        remote.end();
        if (injected() === remote) selectWallet(undefined);
      }
    } catch (e) {
      remote?.end();
      if (remote && injected() === remote) selectWallet(undefined);
      if (!c.signal.aborted) throw e;
    } finally {
      clearTimeout(expiry);
      pairing.current = null;
      displayUri("");
    }
  }
  async function authorize() {
    let chosen = candidate;
    if (modal === "Connect wallet") {
      if (providers.length > 1 && !selectedProvider) return;
      selectWallet(selectedProvider?.provider);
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
      value = rawAmount(amount,sendAsset);
    const token=sendAsset==="tQMS"?undefined:sendAsset;
    if (recipient === account) throw Error("Choose a different recipient.");
    const tx = {
      from: account,
      to: token?stables[token]:recipient,
      value: token?"0x0":"0x"+value.toString(16),
      ...(token?{data:transferData(recipient,value)}:{}),
    };
    if (
      items.some(
        (t) =>
          t.status === "Pending" &&
          !t.market &&
          t.from === account &&
          t.to === recipient &&
          t.token===token && rawAmount(t.amount,sendAsset)===value,
      )
    )
      throw Error(
        "An identical transfer is pending. Check Activity before sending again.",
      );
    const nativeBalance=BigInt(await request("eth_getBalance",[account,"latest"]))
    if(!token&&value>nativeBalance)throw Error(low)
    if(nativeBalance<=(token?BigInt(0):value))throw Error(gasError)
    if(token){
      const [balance]=await tokenRead(stables[token],"balanceOf",[account])
      if(balance<value)throw Error(low)
    }
    if (!modal) {
      approve(false);
      const cost = await estimateCost(tx)
      if ((token?BigInt(0):value) + cost > nativeBalance)
        throw Error("Insufficient balance for amount and network fee.");
      if (snapshot !== draft.current)
        throw Error("Details changed. Review again.");
      setFee(formatEther(cost));
      show("Review transfer");
      return;
    }
    if (!approved || modal !== "Review transfer" || snapshot !== draft.current)
      throw Error("Review your transfer again.");
    const ticket = demo||token ? undefined : await prepare(tx);
    await check(account);
    if (snapshot !== draft.current) throw Error("Review again.");
    let hash: string;
    try {
      hash = await request("eth_sendTransaction", [{ ...tx, chainId: chain }]);
      if (!/^0x[0-9a-f]{64}$/i.test(hash))
        throw Error("Missing transaction hash");
      report(ticket, hash);
    } catch (e: any) {
      if (
        e?.rpcFault || e?.beforeSigning || [4001, 4100, -32002].includes(Number(e?.code)) ||
        /not been authorized/i.test(e?.message || "")
      )
        throw e;
      flag(true);
      show("Check wallet activity");
      return;
    }
    const row: Tx = {
      ...tx,to:recipient,token,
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
    if (demo) {
      watch(hash);
      open(row);
    } else {
      show("");
      say("Pending");
    }
    setAmount("");setSendAsset("tQMS");
    setTo("");
    setFee("");
    refresh((t) => t + 1);
  }
  const [receiveAmount, setReceiveAmount] = useState("");
  const link =
    base +
    "?to=" +
    account +
    (receiveAsset==="tQMS"?"":"&token="+receiveAsset)+
    (receiveAmount ? "&amount=" + encodeURIComponent(receiveAmount) : "");
  let valid = true;
  try {
    if (receiveAmount) rawAmount(receiveAmount,receiveAsset);
  } catch {
    valid = false;
  }
  function contact(c?: Contact) {
    setContactChecked(false);
    setAddr(c?.addr || "");
    edit(c?.addr || "");
    setName(c?.name || "");
    show(c ? "Edit contact" : "Add contact");
  }
  function storeContacts(list: Contact[]) {
    if (!save(book, list)) throw Error("Browser storage unavailable.");
    setContacts(
      [...list].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)),
    );
    show("");
  }
  const recipientBox = useRef<HTMLDivElement>(null);
  const matches = contacts.filter((c) =>
    [c.name, c.addr].some((v) =>
      v.toLowerCase().includes(to.trim().toLowerCase()),
    ),
  );
  const selectedContact = contacts.find(
    (c) => c.addr.toLowerCase() === to.toLowerCase(),
  );
  function pickRecipient(value: string) {
    chooseContact(false);
    setTo(value);
    setFee("");
  }
  useEffect(() => {
    if (!choosing) return;
    function outside(e: Event) {
      if (!recipientBox.current?.contains(e.target as Node))
        chooseContact(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [choosing]);
  const contactRows = (
    <>
      {" "}
      {contacts.map((c) => (
        <div className="person" key={c.addr}>
          <strong>
            <button
              className="star"
              aria-label={tr("Favorite") + " · " + c.name}
              aria-pressed={!!c.favorite}
              onClick={() =>
                storeContacts(
                  contacts.map((x) =>
                    x === c ? { ...x, favorite: !x.favorite } : x,
                  ),
                )
              }
            >
              <Star aria-hidden="true" strokeWidth={1.8} />
            </button>
            {c.name}
          </strong>
          <button onClick={() => copy(c.addr)}>
            {short(c.addr)}
            <Copy />
          </button>
          <button title={tr("Edit contact")} onClick={() => contact(c)}>
            <Pencil />
          </button>
          <button
            className="blue"
            onClick={() => {
              tab(false);
              setTo(c.addr);
            }}
          >
            {tr("Send")} <ArrowUpRight />
          </button>
        </div>
      ))}
    </>
  );
  const primary = account ? "Review transfer" : "Connect wallet";
  const requestPanel = (
    <div className="request">
      <div className="requestCoins" role="group" aria-label={tr("Token")}>
      {(["tQMS","USDT","USDC"] as const).map(s=><button key={s} type="button" aria-pressed={receiveAsset===s} onClick={()=>setReceiveAsset(s)}><TokenIcon symbol={s}/>{s}</button>)}
      </div>
      <label className="qrAmount">
        {tr("Amount (optional)")}
        <span>
          <input
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            inputMode="decimal"
            maxLength={60}
            placeholder={(0).toLocaleString(lang,{minimumFractionDigits:2})}
            value={receiveAmount}
            onChange={(e) => setReceiveAmount(e.target.value.replace(",", "."))}
          />
          <b>
            <TokenIcon symbol={receiveAsset}/> {receiveAsset}
          </b>
        </span>
      </label>
      {!account ? (
        <button className="primary" disabled={busy} onClick={() => run(send)}>
          {tr("Connect wallet")}
        </button>
      ) : valid ? (
        <>
          {demo && <small>{tr("Preview only · No payment possible")}</small>}
          <QRCard
            title={tr(
              !demo && modal === "My QR code" && receiveAsset==="tQMS" && !receiveAmount
                ? "Wallet address"
                : "Payment link",
            )}
            value={
              !demo && modal === "My QR code" && receiveAsset==="tQMS" && !receiveAmount ? account : link
            }
          >
            <button
              className="qrAddress"
              aria-label={tr("Copy address") + " " + short(account)}
              onClick={() => copy(account)}
            >
              <QmsMark /> {short(account)} <Copy />
            </button>
          </QRCard>
          <button className="primary" onClick={() => copy(link)}>
            <Link2 />
            {tr("Copy payment link")}
          </button>
          <div className="qrExports">
            <button
              onClick={(e) => {
                const code = e.currentTarget
                  .closest(".request")!
                  .querySelector(".qr")!
                  .cloneNode(true) as SVGElement;
                code.setAttribute("width", "1024");
                code.setAttribute("height", "1024");
                download(
                  "Qsendra.svg",
                  new XMLSerializer().serializeToString(code),
                  "image/svg+xml",
                );
              }}
            >
              <Download />
              {tr("Save QR")}
            </button>
            {receiveAmount && (
              <button
                onClick={(e) => {
                  const qr = e.currentTarget
                    .closest(".request")!
                    .querySelector(".qr")!
                    .cloneNode(true) as SVGElement;
                  for (const [k, v] of Object.entries({
                    x: 155,
                    y: 135,
                    width: 290,
                    height: 290,
                  }))
                    qr.setAttribute(k, String(v));
                  const stamp = new Date().toISOString();
                  download(
                    "Qsendra-" + Date.now() + ".svg",
                    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="510"><rect width="600" height="510" rx="24" fill="#101b39"/><rect x="145" y="125" width="310" height="310" rx="20" fill="white"/><g fill="white" font-family="sans-serif" text-anchor="middle"><text x="300" y="48" font-size="22">Qsendra · ${demo ? tr("Simulation") : "QMS Testnet"} · ${tr("Invoice")}</text><text x="300" y="102" font-size="${Math.min(32, 790 / (receiveAmount.length + 5))}">${display(receiveAmount, lang)} ${receiveAsset}</text>${new XMLSerializer().serializeToString(qr)}<text x="300" y="455">${account}</text><text x="300" y="485">${stamp}</text></g></svg>`,
                    "image/svg+xml",
                  );
                }}
              >
                <Download />
                {tr("Invoice")} · QR
              </button>
            )}
          </div>
        </>
      ) : (
        <p>{tr(receiveAsset==="tQMS"?"Enter a positive tQMS amount.":"Use up to 6 decimal places.")}</p>
      )}
      {account && (
        <Requests
          hidden={hidden} transfers={demo || hidden ? [] : remote}
          key={account}
          account={account}
          link={link}
          amount={valid ? receiveAmount : ""}
          token={receiveAsset} choose={(n,s)=>{setReceiveAmount(n);if(s)setReceiveAsset(s)}}
        />
      )}
    </div>
  );
  const record = (row: Tx) => {
    if (!demo && row.market && !row.previous && !row.approval) {
      say("");
      offerReceipt("");
      follow(row.hash);
      try {
        sessionStorage.setItem(progressKey, row.hash);
      } catch {}
    } else if (!demo && !row.approval) say("Pending");
    const existing = read<Tx[]>(localKey, local);
    const updated = [
      row,
      ...existing.filter((t) => t.hash !== row.hash && t.hash !== row.previous),
    ];
    if (!save(localKey, updated))
      say("Local storage unavailable. Save the transaction hash.");
    setLocal(updated);
    refresh((x) => x + 1);
  };
  const [rate, setRate] = useState<number | null>(null);
  useEffect(() => {
    if (!account || blocked || page !== "Overview") {
      setRate(null);
      return;
    }
    let active = true;
    async function price() {
      try {
        if (document.hidden) return;
        await check(account);
        const pools = await Promise.all(
          ["USDT", "USDC"].map(async (s) => {
            const pair = [s, "tQMS"];
            return { pair, ratio: await reserves(pair) };
          }),
        );
        if (active) setRate(spotPrices(pools).tQMS ?? null);
      } catch {
        if (active) setRate(null);
      }
    }
    void price();
    const timer = setInterval(price, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [account, blocked, page, tick]);
  const [marketHash, notify] = useState("");
  const received = useRef({ account: "", since: 0, hash: "" });
  useEffect(() => {
    if (demo || !account) return;
    if (received.current.account !== account)
      received.current = {
        account,
        since: Math.floor(Date.now() / 1000) * 1000,
        hash: "",
      };
    const r = remote.find(
      (t) =>
        t.to === account &&
        t.from !== account &&
        t.status === "Confirmed" &&
        t.time >= received.current.since,
    );
    if (r && r.hash !== received.current.hash) {
      received.current.hash = r.hash;
      offerReceipt(r.hash);
    }
  }, [remote, account]);
  useEffect(() => {
    if (!receiptHash) return;
    const timer = setTimeout(() => offerReceipt(""), 5000);
    return () => clearTimeout(timer);
  }, [receiptHash]);
  const readyReceipt =
    receiptHash &&
    items.find((t) => t.hash === receiptHash && t.status === "Confirmed");
  const confirmed = items.find((t) => t.hash === marketHash);
  function done(hash: string) {
    notify(hash);
    refresh((x) => x + 1);
    say(demo ? "Simulation complete" : "Confirmed");
  }
  useEffect(() => {
    document.title =
      tr(route) + " · Qsendra · " + (demo ? tr("Simulation") : "QMS Testnet");
  }, [route, lang]);
  const message = msg &&
    !tracking &&
    !(readyReceipt && (msg === "Confirmed" || msg === "Pending")) && (
      <div role="status" className="toast">
        {tr(msg)}
        {(msg === "Confirmed" || msg === "Simulation complete") &&
          confirmed?.market && (
            <>
              {" "}
              {!hidden && (
                <span>
                  {confirmed.market.actual ? "" : "≈ "}
                  {display(confirmed.market.quote, lang)}{" "}
                  {confirmed.market.second}
                </span>
              )}{" "}
              {!demo && (
                <a
                  href={explorer + "/tx/" + marketHash}
                  target="_blank"
                  rel="noreferrer"
                >
                  {tr("View on explorer")} ↗
                </a>
              )}
            </>
          )}
      </div>
    );
  return (
    <div className={account ? "wrap signedIn" : "wrap guestHome"}>
      {tracking && (
        <MarketProgress
          key={tracking}
          row={local.find(
            (t) => t.hash === tracking || t.previous === tracking,
          )}
          warning={networkWarning}
          hidden={hidden}
          finish={() => {
            follow("");
            try {
              sessionStorage.removeItem(progressKey);
            } catch {}
          }}
          refresh={() => {
            requestedHash.current =
              local.find((t) => t.previous === tracking)?.hash || tracking;
            refresh((n) => n + 1);
          }}
        />
      )}
      <header className="appHeader">
        <a
          className="logo"
          aria-label="Qsendra"
          {...pageLink("Overview")}
        >
          <Wordmark />
        </a>
        {account && (
          <nav aria-label={tr("Main navigation")}>
            {mainTabs.map((n,i) => (
              <a
                data-page={n} aria-current={page===n?"page":undefined}
                className={page === n ? "active" : ""}
                key={n}
                {...pageLink(n)}
              >
                {[<House key="h"/>,<ArrowLeftRight key="a"/>,<ContactRound key="c"/>,<ChartPie key="p"/>][i]}<span>{tr(n)}</span>
              </a>
            ))}
          </nav>
        )}
        <div className="flex">
          <Language />
          {theme}
          <button
            className="account"
            data-wallet-entry={account ? undefined : "external"}
            aria-haspopup="dialog"
            aria-expanded={modal === (account ? "Wallet" : "Connect wallet")}
            aria-label={
              account ? tr("Wallet") + " " + short(account) : undefined
            }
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
              tr("Connect wallet")
            )}
          </button>
        </div>
      {account && (
        <div className="modeBar">
          <Markets
            route={route}
            changeRoute={(next,replace)=>{
              navigate(next,demo,replace)
              setRoute(next)
            }}
            exitRoute={()=>{
              if(!isMarket(currentView(demo)))return
              if(history.state?.qsParent)history.back()
              else {navigate("Overview",demo,true);applyRoute("Overview")}
            }}
            networkWarning={networkWarning}
            rows={local}
            retryTrade={retryTrade}
            hidden={hidden}
            record={record}
            connecting={!!modal}
            account={account}
            blocked={blocked || busy}
            stop={() => blockWallet(true)}
            refresh={(completed, hash) => {
              if (!completed) {
                requestedHash.current = hash;
                refresh((x) => x + 1);
              }
              if (completed) done(hash);
            }}
            connect={() => show("Connect wallet")}
          />
        </div>
      )}
      <div className="queueBar">
        {account && (
          <Notices
            key={account}
            items={items}
            hidden={hidden}
            account={account}
            open={open}
          />
        )}
        {demo && (
          <div className="modeTabs simulationBadge">
            <a className="switchWallet" href={sitePath("/")} aria-label="QMS Testnet" title="QMS Testnet"><QmsMark/>{tr("Simulation")}</a>
          </div>
        )}
        {!demo && (
          <Queue
            absent={offlineHashes}
            onNetwork={setNetworkWarning}
            account={account}
            rows={local}
            hidden={hidden}
            blocked={blocked || busy}
            refresh={(hash) => {
              requestedHash.current = hash;
              refresh((x) => x + 1);
            }}
            record={record}
            archive={(row) => {
              const next = local.map((t) =>
                t.hash === row.hash ? { ...t, archived: true } : t,
              );
              if (!save(localKey, next)) {
                say("Browser storage unavailable.");
                return;
              }
              setLocal(next);
            }}
            retry={(t) => {
              if (t.market?.kind === "Remove liquidity") go("Portfolio");
              else if (t.market) retryMarket({ ...t });
              else {
                tab(false);
                setTo(t.to);
                setSendAsset(t.token??"tQMS");setAmount(t.amount);
              }
            }}
          />
        )}
      </div>
      </header>
      {incoming && (incoming.token??"tQMS")===sendAsset && incoming.to === to && incoming.amount === amount && (
        <article className="incoming">
          <button aria-label={tr("Close")} onClick={() => showLink(undefined)}>
            ×
          </button>
          <b>
            {tr("Payment link")} · {demo ? tr("Simulation") : "QMS Testnet"}{" "}
            {(incoming.amount?display(incoming.amount, lang)+" ":"")+sendAsset}
          </b>
          <p>{incoming.to}</p>
          {tr("Check the recipient and amount before sending.")}
        </article>
      )}
      <main>
        {!demo &&
          !tracking &&
          (!msg || msg === "Confirmed" || msg === "Pending") &&
          account &&
          readyReceipt &&
          !hidden && (
            <aside
              className="receiptNotice"
              key={readyReceipt.hash}
              role="status"
            >
              <CheckCircle2 size={21} />
              <button
                onClick={() => {
                  open(readyReceipt);
                }}
              >
                <strong>
                  {tr(
                    readyReceipt.to === account
                      ? "Received"
                      : readyReceipt.market?.kind || "Transfer",
                  )}{" "}
                  · {tr("Confirmed")}
                </strong>
                <small>
                  {short(readyReceipt.hash)} · {tr("Activity")} ↗
                </small>
              </button>
              <button aria-label={tr("Close")} onClick={() => offerReceipt("")}>
                <X size={16} />
              </button>
            </aside>
          )}
        {account && syncError && !blocked && (
          <div className="syncNotice" role="status">
            {tr("Unable to refresh. Try again.")}
            <button
              className="blue"
              disabled={busy}
              onClick={() => refresh((x) => x + 1)}
            >
              {tr("Refresh")}
            </button>
          </div>
        )}
        {blocked && (
          <p role="alert">
            {tr(
              "Wallet access denied. Transfers paused. Disconnect and stop if you see a security warning.",
            )}
          </p>
        )}
        {page === "Overview" && (
          <div className="grid">
            {account ? (
              <section style={{ alignSelf: "start" }}>
                <div className="card">
                  <Quantum />
                  <b className="sig">
                    <Wordmark symbol />
                  </b>
                  <button onClick={() => hide(!hidden)}>
                    {tr("Available balance")} {hidden ? <EyeOff /> : <Eye />}
                  </button>
                  <div className="money">
                    {hidden
                      ? "••••"
                      : balance
                        ? display(balance, lang).replace(
                            /([.,]\d{2}\d{0,5})\d+$/,
                            "$1…",
                          )
                        : "—"}{" "}
                    <em>tQMS</em>
                    <small className="cardUSD">
                      {hidden
                        ? "••••"
                        : balance && rate
                          ? "≈ " + dollars(Number(balance) * rate, lang)
                          : "—"}
                    </small>
                  </div>
                  <button onClick={() => copy(account)}>
                    {short(account)}
                    <Copy />
                  </button>
                </div>
                {!hidden&&balance&&parseEther(balance)===BigInt(0)&&<div className="firstFunds">
                  {demo ? <button type="button" className="primary" onClick={()=>setBalance(formatEther((globalThis as any).fundDemo()))}>{tr("Add 10 simulated tQMS")}</button> : <>
                  <a href="https://faucet.testnet.qms.finance/" target="_blank" rel="noreferrer">{tr("Get test tokens")} <ExternalLink size={16}/></a>
                  <button onClick={()=>copy(account)}>{tr("Copy address")}</button></>}
                </div>}
                <div className="actions">
                  <button onClick={()=>go("Invoices")}><FileText/>{tr("Invoices")}</button>
                  <button
                    onClick={() => {
                      setReceiveAmount("");
                      show("My QR code");
                    }}
                  >
                    <Grid2x2 />
                    {tr("My QR code")}
                  </button>
                  <button
                    onClick={() => {
                      setReceiveAmount("");
                      show("Payment link");
                    }}
                  >
                    <Link2 />
                    {tr("Payment link")}
                  </button>
                </div>
              </section>
            ) : (
              <section className="hero intro">
                <div className="introCopy">
                  <small className="chainBadge">
                    <QmsMark /> QMS Testnet
                  </small>
                  <h1>
                    {tr("Send freely.")}
                    <br />
                    {tr("Settle on-chain.")}
                  </h1>
                  <p>
                    {tr(
                      "Send and receive tQMS, USDT, USDC, swap tokens, manage liquidity and track your portfolio.",
                    )}
                  </p>
                  <div className="startActions">
                    <button
                      className="primary"
                      data-wallet-entry="local"
                      onClick={openVault}
                    >
                      Qsendra Wallet <ArrowRight />
                    </button>
                    <button
                      className="demoCTA"
                      data-wallet-entry="external"
                      onClick={() => run(send)}
                    >
                      {tr("Connect wallet")} <ArrowRight />
                    </button>
                    <a className="demoCTA" href="/demo">
                      {tr("Explore demo")} <ArrowRight />
                    </a>
                  </div>
                </div>
                <div className="showcase" aria-hidden="true">
                  <div className="card">
                    <svg viewBox="0 0 400 400">
                      {Array.from({ length: 72 }, (_, i) => (
                        <ellipse
                          key={i}
                          cx={215}
                          cy={200}
                          rx={178}
                          ry={48 + i * 1.35}
                          transform={"rotate(" + i * 2.4 + " 216 200)"}
                        />
                      ))}
                    </svg>
                    <span className="foil" aria-hidden="true">
                      <Wordmark symbol />
                    </span>
                    <div className="brandFace">
                      <Wordmark />
                    </div>
                    <span className="chainBadge">
                      <QmsMark /> QMS Testnet
                    </span>
                  </div>
                </div>
              </section>
            )}
            {account && (
              <section className="transfer">
                <div className="tabs">
                  <button
                    className={!receive ? "active" : ""}
                    onClick={() => tab(false)}
                  >
                    {tr("Send")}
                  </button>
                  <button
                    className={receive ? "active" : ""}
                    onClick={() => tab(true)}
                  >
                    {tr("Receive")}
                  </button>
                </div>
                {receive ? (
                  requestPanel
                ) : (
                  <>
                    <div className="amountLabel">
                      <label htmlFor="amount">{tr("Amount")}</label>
                      {demo && (
                        <button
                          className="sample"
                          onClick={() => {
                            tab(false);
                            setAmount("0.01");
                            setTo(address("0x" + "3".repeat(40)));
                          }}
                        >
                          {tr("Fill sample")}
                        </button>
                      )}
                    </div>
                    <div className="field amount">
                      <input
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        id="amount" aria-invalid={!!invalid} aria-describedby="sendIssue"
                        inputMode="decimal"
                        placeholder={(0).toLocaleString(lang,{minimumFractionDigits:2})}
                        maxLength={60}
                        value={editingAmount?amount:amount.replace(".",(1.1).toLocaleString(lang)[1])}
                        onFocus={()=>editAmount(true)} onBlur={()=>editAmount(false)}
                        onChange={(e) => {
                          const v=e.target.value.replace(",",".")
                          if(!/^\d{0,40}(\.\d*)?$/.test(v)||(v.split(".")[1]?.length||0)>(sendAsset==="tQMS"?18:6))return
                          setAmount(v);
                          setFee("");
                        }}
                      />
                      <select className="sendAsset" aria-label={tr("Token")} value={sendAsset} onChange={e=>{setSendAsset(asset(e.target.value));setFee("")}}>
                        {["tQMS","USDT","USDC"].map(s=><option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="sendFunds"><small>{tr("Available balance")} · {hidden?"••••":fundsText?display(fundsText,lang):"—"} {sendAsset}</small>
                    <button type="button" disabled={busy||!fundsText||hidden||!Number(fundsText)} onClick={()=>run(fillAll)}>{tr("MAX")}</button></div>
                    <div id="sendIssue" className="inputIssue" role="status">{(invalid||formIssue)===low?tr(low).replace("tQMS",sendAsset):tr(invalid||(!receiverError&&formIssue!=="Enter a valid, nonzero wallet address."?formIssue:""))}</div>
                    <div
                      ref={recipientBox}
                      className="recipientBox"
                      onKeyDown={(e) => {
                        if (e.key === "Escape") chooseContact(false);
                      }}
                    >
                      <label htmlFor="recipient">
                        {tr("Recipient")}
                        {selectedContact && (
                          <strong> · {selectedContact.name}</strong>
                        )}
                      </label>
                      <div className="field">
                        <input
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          id="recipient" aria-invalid={!!receiverError} aria-describedby="receiverIssue"
                          onFocus={() => chooseContact(contacts.length > 0)}
                          onClick={() => chooseContact(contacts.length > 0)}
                          onKeyDown={(e) => {
                            if (e.key === "ArrowDown" && choosing) {
                              e.preventDefault();
                              recipientBox.current
                                ?.querySelector<HTMLButtonElement>(
                                  ".contactPicker button",
                                )
                                ?.focus();
                            }
                          }}
                          placeholder={tr("Wallet address")}
                          value={to}
                          onChange={(e) => {
                            const s = e.target.value.trim();
                            chooseContact(
                              contacts.length > 0 &&
                                !/^https?:|^0x[0-9a-f]{40}$/i.test(s),
                            );
                            if (/^https?:/.test(s)) decode(s);
                            else setTo(s);
                            setFee("");
                          }}
                        />
                        <button
                          className="recipientContacts"
                          title={tr("Contacts")}
                          aria-label={tr("Contacts")}
                          aria-expanded={choosing}
                          onClick={() => chooseContact(!choosing)}
                        >
                          <Users />
                        </button>
                        <button
                          onClick={() =>
                            run(async () => {
                              chooseContact(false);
                              decode(await navigator.clipboard.readText());
                            })
                          }
                        >
                          {tr("Paste")}
                        </button>
                        <button
                          title={tr("Scan QR")}
                          onClick={() => show("Scan QR code")}
                        >
                          <ScanLine />
                        </button>
                      </div>
                      <div className="inputIssue" id="receiverIssue" role="status">{tr(receiverError||(formIssue==="Enter a valid, nonzero wallet address."?formIssue:""))}</div>
                      {to&&!receiverError&&<small className="receiverCheck">{short(to)}</small>}
                      {choosing && (
                        <div
                          className="contactPicker"
                          role="group"
                          aria-label={tr("Contacts")}
                        >
                          {(selectedContact ? contacts : matches).map((c) => (
                            <button
                              key={c.addr}
                              className="chooseRecipient"
                              title={c.addr}
                              onClick={() => pickRecipient(c.addr)}
                            >
                              <span>
                                <strong>
                                  {c.favorite && (
                                    <Star
                                      className="favoriteMark"
                                      aria-hidden="true"
                                    />
                                  )}
                                  {c.name}
                                </strong>
                                <small>{short(c.addr)}</small>
                              </span>
                              <ArrowRight />
                            </button>
                          ))}
                          <button
                            className="blue addRecipient"
                            onClick={() => {
                              chooseContact(false);
                              contact();
                            }}
                          >
                            <Plus />
                            {tr("Add contact")}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="line">
                      <span>{tr("Network fee")}</span>
                      {previewFee?display(previewFee,lang):"—"} tQMS
                    </div>
                    {previewFee&&amount&&!invalid&&<div className="line"><span>{tr("Estimated total")}</span>
                      <strong>{sendAsset==="tQMS"?display(formatEther(parseEther(amount)+parseEther(previewFee)),lang)+" tQMS":display(amount,lang)+" "+sendAsset+" + "+display(previewFee,lang)+" tQMS"}</strong>
                    </div>}
                    <button
                      className="primary"
                      disabled={busy||!!invalid||!!receiverError||formIssue===gasError}
                      onClick={() => {if(!amount||!to){issue(!amount?"Enter a positive amount with up to 18 decimal places.":"Enter a valid, nonzero wallet address.");document.getElementById(!amount?"amount":"recipient")?.focus();return}run(send)}}
                    >
                      {busy ? tr("Please wait…") : tr(primary)}
                      <ArrowRight />
                    </button>
                  </>
                )}
              </section>
            )}
          </div>
        )}
        {account && page==="Invoices" && <section className="invoicePage">
          <div className="line"><h1>{tr("Invoices")}</h1><button className="blue" onClick={()=>go("Overview")}>{tr("Overview")} →</button></div>
          {requestPanel}
        </section>}
        {account && page === "Portfolio" && (
          <Portfolio
            networkWarning={networkWarning}
            rows={items}
            lastMarket={
              local.find(
                (t) =>
                  t.market &&
                  !t.approval &&
                  !t.cancelled &&
                  t.status === "Confirmed",
              )?.hash || marketHash
            }
            key={"portfolio:" + account}
            account={account}
            hidden={hidden}
            toggle={() => hide(!hidden)}
            blocked={blocked || busy}
            stop={() => blockWallet(true)}
            record={record}
            done={done}
          />
        )}
        {account && (page === "Overview" || page === "Activity") && (
          <Activity
            contacts={contacts}
            hidden={hidden}
            key={page}
            compact={page === "Overview"}
            account={account}
            items={items.filter(
              (t) => !t.legacy && !t.approval && !t.cancelled && !t.cancelling,
            )}
            open={open}
            all={() => go("Activity")}
            notice={demo ? tr("Saved until reload") : notice}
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
                          : "tQMS transfers · Explorer",
                      );
                    })
            }
          />
        )}
        {page === "Contacts" && (
          <section>
            <div className="line">
              <h1>{tr("Contacts")}</h1>
              <button className="outline" onClick={() => contact()}>
                <Plus />
                {tr("Add contact")}
              </button>
            </div>
            {!contacts.length?<p>{demo?tr("No contacts yet. Demo contacts last until reload."):tr("No contacts yet. Contacts stay on this device.")}</p>:<p>
              {demo
                ? tr("In this session for")
                : tr("Saved on this device for")}{" "}
              {short(account)}.
            </p>}
            {contactRows}
          </section>
        )}
      </main>
      <footer className="siteFooter">
        <div className="footBrand">
          <div role="img" aria-label="Qsendra">
            <Wordmark />
          </div>
          <small>
            {demo ? tr("Simulation") : tr("Independent project · QMS Testnet")}
          </small>
        </div>
        <div className="footGroup">
          <h3>{tr("Project")}</h3>
          <a href={sitePath("/about")}>{tr("About")}</a>
          <a href={sitePath("/analytics")}>{tr("Analytics")}</a>
        </div>
        <div className="footGroup">
          <h3>{tr("Resources")}</h3>
          <a href={sitePath("/docs")}>{tr("Docs")}</a>
          <a href={sitePath("/security")}>{tr("Security")}</a>
          <a href={sitePath("/privacy")}>{tr("Privacy")}</a>
        </div>
        <div className="footGroup footTools">
          <h3>{tr("Tools")}</h3>
          {demo ? (
            <>
              <a className="walletEntry" href={sitePath("/#wallet")}>
                {tr("Connect wallet")}
              </a>
              <button onClick={() => location.reload()}>
                {tr("Restart demo")}
              </button>
            </>
          ) : (
            <>
              <a
                href="https://faucet.testnet.qms.finance"
                target="_blank"
                rel="noopener noreferrer"
              >
                {tr("Faucet ↗").replace("↗", "").trim()}{" "}
                <Outbound aria-hidden />
              </a>
              <a href={explorer} target="_blank" rel="noopener noreferrer">
                {tr("Explorer ↗").replace("↗", "").trim()}{" "}
                <Outbound aria-hidden />
              </a>
            </>
          )}
          <a
            href="https://github.com/fuatacarfa/qsendra"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub <Outbound aria-hidden />
          </a>
        </div>
      </footer>
      {!demo && (
        <VaultPanel restored={restored} login={login} account={account} />
      )}
      {!modal && message}
      <dialog
        ref={dialog}
        aria-label={tr(modal)}
        className={leaving ? "leaving" : ""}
        {...backdrop}
        onCancel={(e) => {
          e.preventDefault();
          dismiss();
        }}
      >
        <div className="line">
          <h2>{tr(modal)}</h2>
          <button
            aria-label={tr("Close")}
            title={tr("Close")}
            disabled={busy && !pairUri}
            onClick={dismiss}
          >
            <X />
          </button>
        </div>
        {modal === "Access denied" || modal === "Check wallet activity" ? (
          <section className="stop">
            <CircleAlert />
            <h3>
              {blocked
                ? tr("Wallet permission denied")
                : tr("Transfer status unknown")}
            </h3>
            <p>
              {blocked
                ? tr(
                    "Wallet access denied. Transfers paused. Disconnect and stop if you see a security warning.",
                  )
                : tr(
                    "No reliable confirmation was received. Check your wallet history and the explorer. Do not resend this payment.",
                  )}
            </p>
            <a
              href={explorer + "/address/" + account}
              target="_blank"
              rel="noreferrer"
            >
              {account ? tr("View on explorer ↗") : ""}
            </a>
            <button
              className="outline"
              onClick={() => (demo ? location.reload() : login(""))}
            >
              {demo ? tr("Reset demo") : tr("Disconnect")}
            </button>
          </section>
        ) : modal === "Wallet" ? (
          <div className="walletPanel">
            <div className="card walletCard">
              <Quantum />
              <b className="sig">
                <Wordmark symbol />
              </b>
              <button onClick={() => hide(!hidden)}>
                {tr("Available balance")} {hidden ? <EyeOff /> : <Eye />}
              </button>
              <div
                className={
                  balance && !hidden && display(balance, lang).length > 13
                    ? "money longBalance"
                    : "money"
                }
              >
                {hidden ? "••••" : balance ? display(balance, lang) : "—"}{" "}
                <em>tQMS</em>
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
                {tr("Refresh balance")}
              </button>
            </div>
            <div className="line walletStatus">
              <span className="network">
                <QmsMark /> {demo ? tr("Simulation") : "QMS Testnet"}
              </span>
              <small>{tr("Chain ID 19480")}</small>
            </div>
            <div className="walletShortcuts">
              <button
                onClick={() => {
                  tab(false);
                  dismiss();
                }}
              >
                <Outbound />
                {tr("Send")}
              </button>
              <button
                onClick={() => {
                  tab(true);
                  dismiss();
                }}
              >
                <ArrowDown />
                {tr("Receive")}
              </button>
              <button
                onClick={() => {
                  setReceiveAmount("");
                  show("Payment link");
                }}
              >
                <Link2 />
                {tr("Link")}
              </button>
            </div>
            <div className="walletAddress">
              <QRCard
                identity
                value={
                  demo ? "https://qsendra.invalid/?to=" + account : account
                }
                title={tr("Wallet address")}
              />
              <div>
                <small>{tr("Wallet address")}</small>
                <code>{account}</code>
                <button className="blue" onClick={() => copy(account)}>
                  <Copy />
                  {tr("Copy address")}
                </button>
              </div>
            </div>
            {internal && (
              <button className="outline walletManage" onClick={openVault}>
                <ShieldCheck />
                <span>
                  Qsendra Wallet<small>{tr("Wallet security")}</small>
                </span>
                <ArrowRight />
              </button>
            )}
            {!hidden && !demo && account && (
              <Allowances
                key={"allowances:" + account}
                account={account}
                blocked={blocked || busy}
                rows={local}
                record={record}
                stop={() => blockWallet(true)}
              />
            )}
            {!demo && (
              <div className="fundWallet">
                <a
                  href={explorer + "/address/" + account}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {tr("View on explorer")} <ExternalLink />
                </a>
                <a
                  href="https://faucet.testnet.qms.finance/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {tr("Faucet ↗").replace("↗", "").trim()} <ExternalLink />
                </a>
              </div>
            )}
            {internal && (
              <small className="lockHint">
                {tr(
                  "Locks 15 minutes after unlocking. Refreshing does not reset the timer.",
                )}
              </small>
            )}
            <p>
              <ShieldCheck />
              {internal
                ? tr(
                    "Test tokens only. Keep your password and backup separately. Neither can be recovered for you.",
                  )
                : demo
                  ? tr("Sample address only. Never send assets to it.")
                  : tr(
                      "Test tokens only. Disconnect ends this session. Manage site permissions in your wallet.",
                    )}
            </p>
            {demo && <a className="outline" href={(globalThis as any).emptyDemo ? location.pathname : "?start=empty"}>
              {(globalThis as any).emptyDemo ? tr("Open funded demo") : tr("Try an empty wallet")}
            </a>}
            <button className="endSession" onClick={() => (demo ? location.reload() : login(""))}>
              <LogOut />
              {demo ? tr("Reset demo") : tr("Disconnect")}
            </button>
          </div>
        ) : modal === "Connect wallet" ? (
          <div className="permissions">
            <button
              className="outline"
              disabled={busy}
              onClick={() => {
                show("");
                openVault();
              }}
            >
              Qsendra Wallet <ArrowRight />
            </button>
            <p>{tr("Cancel if your wallet displays a security warning.")}</p>
            <strong>{tr("QMS Testnet only")}</strong>
            <h3>{tr("What you share")}</h3>
            <p>
              {tr(
                "Qsendra requests your selected public address and reads your network and balance. QMS Explorer receives the address to show activity.",
              )}
            </p>
            <p>
              {tr(
                "Contacts and sent transfers stay in this browser. Connecting requires no signature or spending approval.",
              )}
            </p>
            {!demo && !wcId && !providers.length && <p>{tr("WalletConnect is unavailable. Use Qsendra Wallet or a browser wallet on QMS Testnet.")}</p>}
            {!demo &&
              wcId &&
              (pairUri ? (
                <div style={{ textAlign: "center" }}>
                  <QRCard value={pairUri} title="WalletConnect" />
                  <a className="outline" href={pairUri} rel="noreferrer">
                    {tr("Connect wallet")} ↗
                  </a>
                  <p>
                    <button
                      className="blue"
                      onClick={() =>
                        (
                          navigator.clipboard?.writeText(pairUri) ??
                          Promise.reject()
                        ).catch(() => say("Please try again."))
                      }
                    >
                      WalletConnect · {tr("Copy")}
                    </button>
                  </p>
                </div>
              ) : (
                <button
                  className="outline"
                  disabled={busy}
                  onClick={() => run(remoteWallet)}
                >
                  WalletConnect <ArrowRight />
                </button>
              ))}
            {providers.length > 0 && (
              <label className="providerSelect">
                {tr("Connect wallet")}
                <select
                  disabled={busy}
                  value={selectedProvider?.id ?? ""}
                  onChange={(e) => setWalletId(e.target.value)}
                >
                  {providers.length > 1 && (
                    <option disabled value="">
                      {tr("Choose a wallet")}
                    </option>
                  )}
                  {providers.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {providerReady || providers.length ? (
              <button
                className="primary"
                disabled={busy || (providers.length > 1 && !selectedProvider)}
                onClick={() => run(authorize)}
              >
                {busy
                  ? tr("Waiting for wallet…")
                  : tr("Request account access")}{" "}
                <ArrowRight />
              </button>
            ) : (
              <a
                className="blue"
                href={
                  /Android|iPhone|iPad/i.test(navigator.userAgent)
                    ? "https://link.metamask.io/dapp/qsendra.vercel.app/" +
                      (incoming &&
                      (incoming.token??"tQMS")===sendAsset && incoming.to === to &&
                      incoming.amount === amount
                        ? "?to=" +
                          encodeURIComponent(incoming.to) + (incoming.token?"&token="+incoming.token:"")+
                          (incoming.amount
                            ? "&amount=" + encodeURIComponent(incoming.amount)
                            : "")
                        : "")
                    : "https://metamask.io/download/"
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                {tr(
                  /Android|iPhone|iPad/i.test(navigator.userAgent)
                    ? "Open in MetaMask ↗"
                    : "Get MetaMask ↗",
                )}
              </a>
            )}
          </div>
        ) : modal === "Switch network" || modal === "Add network" ? (
          <div className="permissions">
            <strong>{short(candidate)}</strong>
            <p>
              {tr(
                "Continue only with QMS Testnet. Check the network details in your wallet.",
              )}
            </p>
            <dl>
              <dt>{tr("Chain ID")}</dt>
              <dd>19480</dd>
              <dt>{tr("Currency")}</dt>
              <dd>QMS</dd>
              <dt>RPC</dt>
              <dd>{rpc}</dd>
              <dt>{tr("Explorer")}</dt>
              <dd>{explorer}</dd>
            </dl>
            <button
              disabled={busy}
              className="primary"
              onClick={() => run(authorize)}
            >
              {modal === "Add network"
                ? tr("Add QMS Testnet")
                : tr("Switch to QMS Testnet")}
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
              {tr("Name")}
              <input
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={35}
                id="personName" value={name}
                onChange={(e) => setName(e.target.value)}
              />
            {contactChecked&&!name.trim()&&<small className="inputIssue">{tr("Enter a name.")}</small>}</label>
            <label>
              {tr("Wallet address")}
              <input
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                id="personAddress" value={addr}
                onChange={(e) => setAddr(e.target.value.trim())}
              />
            {contactChecked&&!validAddress(addr)&&<small className="inputIssue">{tr("Enter a valid, nonzero wallet address.")}</small>}</label>
            <button
              className="primary"
              onClick={() =>
                run(async () => {
                  setContactChecked(true)
                  if(!name.trim()||!validAddress(addr)){document.getElementById(!name.trim()?"personName":"personAddress")?.focus();return}
                  const a = address(addr);
                  if (
                    !name.trim() ||
                    contacts.some((c) => c.addr === a && a !== editing)
                  )
                    throw Error("Enter a name and a unique address.");
                  if (page === "Overview" && !editing) pickRecipient(a);
                  storeContacts([
                    ...contacts.filter((c) => c.addr !== editing),
                    {
                      name: name.trim(),
                      addr: a,
                      favorite: contacts.find((x) => x.addr === editing)
                        ?.favorite,
                    },
                  ]);
                })
              }
            >
              {tr("Save contact")}
            </button>
            {editing && (
              <button
                onClick={async () => {
                  if (await decide(tr("Remove this contact?"), tr))
                    run(async () =>
                      storeContacts(contacts.filter((c) => c.addr !== editing)),
                    );
                }}
              >
                <Trash2 />
                {tr("Remove")}
              </button>
            )}
          </>
        ) : modal === "Payment link" || modal === "My QR code" ? (
          requestPanel
        ) : modal === "Review transfer" ? (
          <div className="review">
            <div className="reviewHero">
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
              <div className="reviewBrand">
                <span className="chainBadge">
                  <QmsMark />
                  QMS Testnet
                </span>
                {demo && <span className="sampleTag">{tr("Simulation")}</span>}
                <Wordmark symbol />
              </div>
              <small>{tr("You're sending")}</small>
              <strong>
                {display(amount,lang)} <em>{sendAsset}</em>
              </strong>
            </div>
            {(contacts.some(
              (c) =>
                c.addr.toLowerCase() !== to.toLowerCase() &&
                (c.addr.slice(0, 8).toLowerCase() ===
                  to.slice(0, 8).toLowerCase() ||
                  c.addr.slice(-6).toLowerCase() ===
                    to.slice(-6).toLowerCase()),
            ) ||
              /^0x0{24}/i.test(to)) && (
              <p role="alert" className="impactWarning">
                {tr("Unusual address. Check every character.")}
              </p>
            )}
            <div className="route">
              {[account, address(to)].map((a, i) => (
                <div key={a}>
                  <span className="avatar" aria-hidden>
                    {a.slice(2, 4)}
                  </span>
                  <div>
                    <small>
                      {i ? tr("To · Recipient") : tr("From · Your wallet")}
                    </small>
                    <code>{a}</code>
                  </div>
                  <button
                    aria-label={i ? tr("Copy recipient") : tr("Copy sender")}
                    onClick={() => copy(a)}
                  >
                    <Copy />
                  </button>
                </div>
              ))}
            </div>
            {sendAsset!=="tQMS"&&<div className="tokenDestination"><small>{tr("Token contract")} · {sendAsset}</small><code>{stables[sendAsset]}</code></div>}
            <div className="summary">
              <div className="line">
                <small>{tr("Estimated fee")}</small>
                <span>{display(fee,lang)} tQMS</span>
              </div>
              <div className="line">
                <strong>{tr("Estimated total")}</strong>
                <strong>
                  {sendAsset==="tQMS"?display(formatEther(units(amount)+parseEther(fee)),lang)+" tQMS":display(amount,lang)+" "+sendAsset+" + "+display(fee,lang)+" tQMS"}
                </strong>
              </div>
            </div>
            <div className="reviewBottom">
              <p>
                <ShieldCheck />
                {demo
                  ? tr("Simulation only. No transaction will be broadcast.")
                  : tr(
                      "Verify the full address and amount in your wallet. Cancel if a security warning appears.",
                    )}
              </p>
              <label className="consent">
                <input
                  type="checkbox"
                  checked={approved}
                  disabled={busy}
                  onChange={(e) => approve(e.target.checked)}
                />
                {tr("I verified the recipient and amount.")}
              </label>
              <button
                className="primary"
                disabled={!approved || busy || leaving}
                onClick={() => run(send)}
              >
                {busy
                  ? tr("Waiting for wallet…")
                  : demo
                    ? tr("Simulate transfer")
                    : tr("Confirm in wallet")}
                <ArrowRight />
              </button>
              <button className="edit" disabled={busy} onClick={dismiss}>
                {tr("Edit transfer")}
              </button>
            </div>
          </div>
        ) : (
          detail && (
            <>
              {detail.market ? (
                <div className="marketSummary">
                  <strong>{tr(detail.market.kind)}</strong>
                  <p>
                    {display(detail.amount, lang)} {detail.market.first}{" "}
                    {detail.market.kind === "Swap" ? "→" : "+"}{" "}
                    {display(detail.market.quote, lang)} {detail.market.second}
                  </p>
                  <small>
                    {tr(
                      detail.market.actual
                        ? "Settled amounts"
                        : "Quoted amounts",
                    )}
                  </small>
                </div>
              ) : (
                <h1>
                  {detail.status === "Failed"
                    ? ""
                    : detail.from === account
                      ? "−"
                      : "+"}
                  {display(detail.amount, lang)} {detail.token??"tQMS"}
                </h1>
              )}
              <span className={detail.status}>
                {detail.status === "Confirmed" && <CheckCircle2 />}
                {tr(detail.status)}
              </span>
              {(demo || page === "Activity") &&
                detail.status === "Confirmed" &&
                !detail.approval &&
                !detail.cancelled &&
                !detail.legacy && (
                  <Receipt key={detail.hash + lang} t={detail} />
                )}
              <dl>
                {[
                  ["Network", demo ? tr("Simulation") : "QMS Testnet"],
                  [
                    "Date",
                    detail.time
                      ? date(detail.time, lang) + " UTC"
                      : tr("Unknown"),
                  ],
                  ["From", detail.from],
                  ["To", detail.to],
                  ["Network fee", localNumbers(detail.fee || "—",lang) + " tQMS"],
                  [demo ? "Simulation ID" : "Transaction hash", detail.hash],
                ].map(([k, v]) => (
                  <div className="line" key={k}>
                    <dt>{tr(k)}</dt>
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
              {(demo || page === "Activity") &&
                detail.status === "Confirmed" &&
                !detail.approval &&
                !detail.cancelled &&
                !detail.legacy && (
                  <>
                    <details className="receiptText" key={detail.hash}>
                      <summary>{tr("View or copy receipt")}</summary>
                      <pre>{receipt(detail, tr, lang)}</pre>
                      <button onClick={() => copy(receipt(detail, tr, lang))}>
                        <Copy /> {tr("Copy receipt")}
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
                  {tr("View on explorer ↗")}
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
