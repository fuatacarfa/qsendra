import {localNumbers} from "./locales";
import {feedback} from "./feedback";
import { useState, useRef, useEffect } from "react";
import { formatUnits } from "ethers";
import { read, router, abi, tokens, pools, decimals, gasFee } from "./qwap";
import { check, request, short, type Tx } from "./payments";
import { guard } from "./network";
import { decide } from "./decision";
import { useLanguage } from "./Language";

const contracts = [
  ...Object.entries(tokens).filter(([name]) => name !== "tQMS"),
  ...Object.entries(pools).map(([key, a]) => [key + " LP", a]),
];
export default function Allowances({
  account,
  blocked,
  record,
  rows,
  stop,
}: {
  account: string;
  blocked: boolean;
  record: (t: Tx) => void;
  rows: Tx[];
  stop: () => void;
}) {
  const { tr,lang } = useLanguage(),
    [data, set] = useState<Record<string, string>>({}),
    [busy, wait] = useState(false),
    [msg, say] = useState("");
  const [shown, expand] = useState(false);
  const live = useRef(false);
  const latest = rows.find(
    (t) => t.approval && !t.market && t.from === account,
  );
  useEffect(() => {
    if (shown && !busy && !blocked) void act();
  }, [shown, latest?.status, latest?.hash, blocked]);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  async function act(target?: string) {
    if (busy || blocked) return;
    wait(true);
    say("");
    try {
      await check(account);
      if (!target) {
        const result = await Promise.all(
          contracts.map(async ([name, to]) => {
            try {
              return [
                to,
                formatUnits(
                  (await read(to, "allowance", [account, router]))[0],
                  name.endsWith(" LP") ? 18 : decimals(name),
                ),
              ];
            } catch (e: any) {
              if (Number(e.code) === 4100) throw e;
              return [to, "—"];
            }
          }),
        );
        await check(account);
        set(Object.fromEntries(result));
        if (result.some(([, v]) => v === "—"))
          say("Unable to refresh. Try again.");
        else if (!result.some(([, v]) => Number(v) > 0))
          say("No active Qwap permissions.");
        return;
      }
      const name = contracts.find(([, to]) => to === target)?.[0];
      if (!name || !live.current) return;
      const tx = {
        from: account,
        to: target,
        value: "0x0",
        data: abi.encodeFunctionData("approve", [router, 0]),
      };
      const fee = await gasFee(tx);
      if (fee === "—") throw Error();
      if (
        !live.current ||
        !(await decide(
          tr("Revoke") + " · " + name,
          tr,
          [
            [tr("Wallet address"), account],
            [tr("Token contract"), target],
            ["Qwap · " + tr("Spender"), router],
            [tr("Network fee"), "≈ " + localNumbers(fee,lang) + " tQMS"],
          ],
          tr(
            "This sets the Qwap allowance to zero. Your tokens and liquidity stay in place.",
          ),
        ))
      )
        return;
      await guard();
      await check(account);
      if (!live.current) return;
      const hash = await request("eth_sendTransaction", [tx]);
      if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw Error();
      record({
        ...tx,
        approval: true,
        amount: "0",
        time: Date.now(),
        hash,
        fee: "",
        status: "Pending",
      });
      set({});
      say("Pending");
    } catch (e: any) {
      if (Number(e.code) === 4100) stop();
      say(feedback(e,"Data unavailable"));
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="qsBadge walletAccess"
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>Qwap · {tr("Spending permissions")}</summary>
      <p>
        {tr(
          "Only Qwap can use these allowances. Revoking is optional and costs a network fee.",
        )}
      </p>
      <code>{router}</code>
      <button
        className="outline"
        disabled={busy || blocked}
        onClick={() => act()}
      >
        {busy ? "…" : tr("Refresh")}
      </button>
      <span role="status">
        {tr(latest?.status === "Pending" ? "Pending" : msg)}
      </span>
      {contracts.map(
        ([name, to]) =>
          Number(data[to]) > 0 && (
            <div key={to}>
              <span>
                {name} · {short(to)}
                <br />
                {localNumbers(data[to],lang)}
              </span>
              <button
                className="outline"
                disabled={
                  busy ||
                  blocked ||
                  rows.some(
                    (t) => t.to === to && t.approval && t.status === "Pending",
                  )
                }
                onClick={() => act(to)}
              >
                {tr("Revoke")}
              </button>
            </div>
          ),
      )}
    </details>
  );
}
