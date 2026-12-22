import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { demo, type Tx, explorer } from "./payments";

async function pdf(t: Tx) {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const title = demo ? "Simulated receipt" : "Testnet transfer receipt";
  doc.setTitle("Qsendra | " + title);
  const p = doc.addPage([595, 780]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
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
  text("Qsendra", 713, 25, bold);
  text("QMS TESTNET   /   19480", 716, 10, bold, soft, 431);
  line(685);
  text(title.toUpperCase(), 642, 12, bold, blue);
  text(t.amount + " QMS", 585, 38, bold);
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
    ["Network fee", t.fee ? t.fee + " QMS" : "Unavailable"],
    [demo ? "Simulation ID" : "Transaction hash", t.hash],
  ];
  rows.forEach(([label, value], i) => {
    const y = 518 - i * 77;
    line(y);
    text(label, y - 26, 11, bold, soft);
    text(value, y - 49, 12, mono);
  });
  line(133);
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
    regular,
    soft,
  );
  return URL.createObjectURL(
    new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" }),
  );
}
export default function Receipt({ t }: { t: Tx }) {
  const [url, set] = useState("");
  const { hash, time, amount, from, to, fee } = t;
  useEffect(() => {
    let active = true,
      link = "";
    pdf({ hash, time, amount, from, to, fee, status: "Confirmed" })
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
  }, [hash, time, amount, from, to, fee]);
  if (url === "error")
    return <p role="alert">PDF unavailable. Copy the receipt below.</p>;
  return url ? (
    <a
      className="primary"
      download={`${demo ? "Demo-" : ""}Qsendra-${hash.slice(-12)}.pdf`}
      href={url}
    >
      <Download /> Download receipt
    </a>
  ) : (
    <button disabled className="primary">
      Preparing PDF…
    </button>
  );
}
