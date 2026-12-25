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
  const { tr } = useLanguage(),
    [data, set] = useState<Record<string, string>>({}),
    [busy, wait] = useState(false),
    [msg, say] = useState("");
  const live = useRef(false);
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
            } catch {
              return [to, "—"];
            }
          }),
        );
        await check(account);
        set(Object.fromEntries(result));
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
          [
            tr("Revoke"),
            name,
            account,
            router,
            tr("Network fee") + " ≈ " + fee + " tQMS",
          ].join("\n"),
          tr,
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
      say("");
    } catch (e: any) {
      if (Number(e.code) === 4100) stop();
      say(Number(e.code) === 4001 ? "Request cancelled." : "Data unavailable");
    } finally {
      wait(false);
    }
  }
  return (
    <details className="qsBadge permissions">
      <summary>Qwap · {tr("Spending permissions")}</summary>
      <code>{router}</code>
      <button
        className="outline"
        disabled={busy || blocked}
        onClick={() => act()}
      >
        {busy ? "…" : tr("Refresh")}
      </button>
      <span role="status">{tr(msg)}</span>
      {contracts.map(
        ([name, to]) =>
          data[to] && (
            <div key={to}>
              <span>
                {name} · {short(to)}
                <br />
                {data[to]}
              </span>
              {Number(data[to]) > 0 && (
                <button
                  className="outline"
                  disabled={
                    busy ||
                    blocked ||
                    rows.some(
                      (t) =>
                        t.to === to && t.approval && t.status === "Pending",
                    )
                  }
                  onClick={() => act(to)}
                >
                  {tr("Revoke")}
                </button>
              )}
            </div>
          ),
      )}
    </details>
  );
}
