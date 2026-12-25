"use client";
import { useEffect, useState } from "react";
import { formatEther, getAddress } from "ethers";
import Wordmark from "../Wordmark";
import Language, { useLanguage } from "../Language";
import { chain, explorer } from "../payments";
import { rpcRead } from "../network";
export default function Verify() {
  const { tr } = useLanguage(),
    [value, input] = useState(""),
    [status, set] = useState(""),
    [row, show] = useState<string[]>([]);
  async function verify(hash: string) {
    show([]);
    if (!/^0x[0-9a-f]{64}$/i.test(hash)) {
      set("Data unavailable");
      return;
    }
    set("…");
    try {
      const [network, tx, r] = await Promise.all([
        rpcRead("eth_chainId"),
        rpcRead("eth_getTransactionByHash", [hash]),
        rpcRead("eth_getTransactionReceipt", [hash]),
      ]);
      if (
        network !== chain ||
        tx?.hash?.toLowerCase() !== hash.toLowerCase() ||
        r?.transactionHash?.toLowerCase() !== hash.toLowerCase() ||
        !r.blockHash ||
        tx.blockHash !== r.blockHash ||
        tx.from !== r.from ||
        tx.to !== r.to ||
        !["0x0", "0x1"].includes(r.status)
      )
        throw Error();
      show([
        hash,
        getAddress(tx.from),
        getAddress(tx.to),
        formatEther(tx.value) + " tQMS",
      ]);
      set(r.status === "0x1" ? "Confirmed" : "Failed");
    } catch {
      set("Data unavailable");
    }
  }
  useEffect(() => {
    const hash = location.hash.slice(1);
    if (hash) {
      input(hash);
      void verify(hash);
    }
  }, []);
  return (
    <div className="app">
      <main className="verifyBox">
        <div className="verifyTop">
          <a href="/" aria-label="Qsendra">
            <Wordmark />
          </a>
          <Language />
        </div>
        <h1>{tr("Verify transaction")}</h1>
        <p>QMS Testnet · 19480</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify(value.trim());
          }}
        >
          <input
            aria-label={tr("Transaction hash")}
            placeholder="0x…"
            value={value}
            disabled={status === "…"}
            onChange={(e) => {
              input(e.target.value);
              show([]);
              set("");
            }}
          />
          <button className="primary" disabled={status === "…"}>
            {tr("Verify transaction")}
          </button>
        </form>
        <h2 role="status" className={status}>
          {tr(status)}
        </h2>
        {row.length > 0 && (
          <>
            <p>
              {tr(
                "Check the PDF against the chain. Token amounts require the explorer.",
              )}
            </p>
            {row.map((v, i) => (
              <div className="qsBadge" key={i}>
                {tr(["Transaction hash", "From", "To", "Native value"][i])}
                <br />
                <code>{v}</code>
              </div>
            ))}
            <a
              href={explorer + "/tx/" + row[0]}
              target="_blank"
              rel="noreferrer"
            >
              {tr("View on explorer ↗")}
            </a>
          </>
        )}
      </main>
    </div>
  );
}
