import { recordAmount } from "./locales";
import { useLanguage } from "./Language";
import { QRCodeCanvas } from "qrcode.react";
import { useEffect, useState, useRef } from "react";
import { Download } from "lucide-react";
import { demo, type Tx, explorer } from "./payments";

async function pdf(
  store: (blob: Blob) => void,
  qr: HTMLCanvasElement | null,
  t: Tx,
  lang: string,
  tr: (s: string) => string,
) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const title = t.market
    ? (demo ? tr("Simulated receipt") + " / " : "QMS Testnet / ") +
      tr(t.market.kind)
    : tr(demo ? "Simulated receipt" : "Testnet transfer receipt");
  doc.setTitle("Qsendra | " + title);
  const p = doc.addPage([595, 780]);
  let local;
  if (lang !== "en") {
    const fontkit = await import("@pdf-lib/fontkit");
    doc.registerFontkit(fontkit.default);
    const font =
      lang === "zh"
        ? await import("./chineseFont")
        : await import("./latinFont");
    local = await doc.embedFont(font.default);
  }
  const numeric = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = local ?? (await doc.embedFont(StandardFonts.Helvetica));
  const bold = local ?? numeric;
  const mono = await doc.embedFont(StandardFonts.Courier);
  const ink = rgb(0.075, 0.09, 0.13),
    blue = rgb(0.06, 0.27, 0.92),
    soft = rgb(0.31, 0.36, 0.44);
  function text(
    s: string,
    y: number,
    size = 12,
    font = regular,
    color = ink,
    x = 42,
    max = 511,
  ) {
    s = tr(s);
    p.drawText(s, {
      x,
      y,
      size: Math.min(size, (size * max) / font.widthOfTextAtSize(s, size)),
      font,
      color,
    });
  }
  function line(y: number) {
    p.drawRectangle({
      x: 42,
      y,
      width: 511,
      height: 1,
      color: rgb(0.86, 0.88, 0.91),
    });
  }
  p.drawRectangle({ x: 0, y: 773, width: 595, height: 7, color: blue });
  const logo = await doc.embedPng((await import("./receiptLogo")).default);
  p.drawImage(logo, { x: 42, y: 707, width: 135, height: 30.6 });
  text("QMS TESTNET   /   19480", 716, 10, numeric, soft, 431);
  line(685);
  text(lang === "en" ? title.toUpperCase() : title, 642, 12, bold, blue);
  if (t.market) {
    text(
      recordAmount(t.amount,lang) +
        " " +
        t.market.first +
        (t.market.kind === "Swap" ? "  ->  " : "  +  ") +
        recordAmount(t.market.quote,lang) +
        " " +
        t.market.second,
      603,
      26,
      numeric,
    );
    text(
      t.market.actual ? "Settled amounts" : "Quoted amounts",
      578,
      12,
      bold,
      blue,
    );
  } else text(recordAmount(t.amount,lang)+" "+(t.token??"tQMS"), 585, 38, numeric);
  text(
    demo
      ? "SIMULATION ONLY   /   No funds moved"
      : "Testnet only   /   No monetary value",
    554,
    13,
    bold,
    soft,
  );
  const rows = [
    [
      "Date and time (UTC)",
      new Date(t.time).toISOString().replace("T", " ").slice(0, 19),
    ],
    ["From", t.from],
    ["To", t.to],
    ["Network fee", t.fee ? recordAmount(t.fee,lang) + " tQMS" : "Unavailable"],
    [demo ? "Simulation ID" : "Transaction hash", t.hash],
  ];
  rows.forEach(([label, value], i) => {
    const y = 518 - i * 77;
    line(y);
    text(label, y - 26, 11, bold, soft);
    text(value, y - 49, 12, value === "Unavailable" ? regular : mono);
  });
  line(133);
  if (qr && !demo) {
    const code = await doc.embedPng(qr.toDataURL());
    p.drawImage(code, { x: 454, y: 16, width: 108, height: 108 });
  }
  text(
    demo
      ? "This record is not proof of payment."
      : "Verify this transaction on QMS Explorer.",
    94,
    13,
    bold,
  );
  text(
    demo
      ? "Created in Qsendra Simulation. No transaction was submitted to the network."
      : explorer + "/tx/" + t.hash,
    70,
    11,
    demo ? regular : mono,
    soft,
    42,
    demo ? 511 : 398,
  );
  const blob = new Blob([new Uint8Array(await doc.save())], {
    type: "application/pdf",
  });
  store(blob);
  return URL.createObjectURL(blob);
}
export default function Receipt({ t }: { t: Tx }) {
  const { tr, lang } = useLanguage();
  const file = useRef<Blob | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, warn] = useState("");
  const [url, set] = useState("");
  const { hash, time, amount, from, to, fee, market,token } = t;
  useEffect(() => {
    let active = true,
      link = "";
    set("");
    pdf(
      (blob) => {
        if (active) file.current = blob;
      },
      canvas.current,
      { hash, time, amount, from, to, fee, market,token, status: "Confirmed" },
      lang,
      tr,
    )
      .then((v) => {
        if (active) {
          link = v;
          set(v);
        } else URL.revokeObjectURL(v);
      })
      .catch(() => {
        if (active) set("error");
      });
    return () => {
      active = false;
      if (link) URL.revokeObjectURL(link);
    };
  }, [
    hash,
    time,
    amount,
    from,
    to,
    fee,
    lang,
    token,market?.kind,
    market?.first,
    market?.second,
    market?.actual,
    market?.quote,
  ]);
  if (url === "error")
    return <p role="alert">{tr("PDF unavailable. Copy the receipt below.")}</p>;
  return (
    <>
      {!demo && (
        <div hidden>
          <QRCodeCanvas
            ref={canvas}
            marginSize={4}
            size={512}
            value={"https://qsendra.vercel.app/verify#" + hash}
          />
        </div>
      )}
      {market?.actual && market.original && market.kind === "Swap" && (
        <div className="qsBadge">
          {tr("Quoted amounts")} · {recordAmount(market.original,lang)} → {tr("Settled amounts")} ·{" "}
          {recordAmount(market.quote,lang)} {market.second}
        </div>
      )}
      {url && !demo && (
        <>
          <a
            className="blue"
            href={"/verify#" + hash}
            target="_blank"
            rel="noreferrer"
          >
            {tr("Verify transaction")}
          </a>
          {
            <button
              className="outline"
              onClick={async () => {
                try {
                  warn("");
                  if (!navigator.share) {
                    await navigator.clipboard.writeText(
                      location.origin + "/verify#" + hash,
                    );
                    warn("Verification link copied");
                    return;
                  }
                  const f = new File(
                    [file.current!],
                    "Qsendra-" + hash.slice(-12) + ".pdf",
                    { type: "application/pdf" },
                  );
                  await navigator.share(
                    navigator.canShare?.({ files: [f] })
                      ? { files: [f] }
                      : { url: location.origin + "/verify#" + hash },
                  );
                } catch (e: any) {
                  if (e.name !== "AbortError") warn("Data unavailable");
                }
              }}
            >
              {tr("Share receipt")}
            </button>
          }
          {error && <small>{tr(error)}</small>}
        </>
      )}
      {url ? (
        <a
          className="primary"
          download={`${demo ? "Demo-" : ""}Qsendra-${hash.slice(-12)}.pdf`}
          href={url}
        >
          <Download /> {tr("Download receipt")}
        </a>
      ) : (
        <button disabled className="primary">
          {tr("Preparing PDF…")}
        </button>
      )}{" "}
    </>
  );
}
