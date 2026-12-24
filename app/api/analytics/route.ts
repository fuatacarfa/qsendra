import { createHmac } from "node:crypto";
import { after } from "next/server";
import { del, list, put } from "@vercel/blob";
import { aggregate, day, commitment, type Entry } from "../../metrics";
import { abi, router, tokens } from "../../qwap";
import { rpc, chain } from "../../payments";
export const dynamic = "force-dynamic";
const mac = (data: string) =>
  createHmac("sha256", process.env.BLOB_READ_WRITE_TOKEN!)
    .update("qs/1/" + data)
    .digest("hex");
const valid = (s: string) =>
  typeof s === "string" && /^0x[a-f0-9]{64}$/.test(s);
async function call(method: string, params: unknown[] = []) {
  const res = await fetch(rpc, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
    signal: AbortSignal.timeout(5500),
  });
  const data = await res.json();
  if (!res.ok || data.error || data.result === undefined) throw Error();
  return data.result;
}
function classify(tx: any) {
  if (
    tx.input.startsWith("0x095ea7b3") &&
    Object.values(tokens).some((a) => a.toLowerCase() === tx.to.toLowerCase())
  ) {
    const [spender, limit] = abi.decodeFunctionData("approve", tx.input);
    return spender.toLowerCase() === router.toLowerCase() && limit > BigInt(0)
      ? 3
      : -1;
  }
  if (tx.to.toLowerCase() !== router.toLowerCase())
    return tx.input === "0x" &&
      BigInt(tx.value) > BigInt(0) &&
      BigInt(tx.to) !== BigInt(0)
      ? 0
      : -1;
  const decoded = abi.parseTransaction({ data: tx.input });
  if (!decoded) return -1;
  const { name, args } = decoded;
  if (args[args.length - 2].toLowerCase() !== tx.from.toLowerCase()) return -1;
  const swap = name.startsWith("swapExact");
  if (!swap && !name.startsWith("addLiquidity")) return -1;
  const path: string[] = swap
    ? args[args.length - 3]
    : args.slice(0, name === "addLiquidity" ? 2 : 1);
  if (
    !path.every((a) =>
      Object.values(tokens).some((b) => a.toLowerCase() === b.toLowerCase()),
    )
  )
    return -1;
  return swap ? 1 : 2;
}
const status = (status: number) => new Response(null, { status });
export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== "https://qsendra.vercel.app" ||
    req.headers.get("content-type") !== "application/json" ||
    Number(req.headers.get("content-length")) > 1024
  )
    return status(400);
  try {
    const { ticket, digest, hash: raw } = await req.json();
    if (valid(digest)) {
      const [network, head] = await Promise.all([
        call("eth_chainId"),
        call("eth_blockNumber"),
      ]);
      if (network !== chain || !Number.isSafeInteger(Number(head)))
        return status(503);
      const data = [digest, head, Date.now()].join(".");
      return Response.json({ ticket: data + "." + mac(data) });
    }
    const hash = typeof raw === "string" && raw.toLowerCase();
    if (!valid(hash) || typeof ticket !== "string") return status(400);
    const [expected, head, at, sig] = ticket.split(".");
    if (
      !valid(expected) ||
      mac([expected, head, at].join(".")) !== sig ||
      Date.now() - Number(at) > day
    )
      return status(400);
    const path = ["pending", at, head, expected, hash].join("/");
    await put(path, "1", {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    after(async () => {
      for (const delay of [0, 4000, 10000, 15000]) {
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        if (await settle(path)) return;
      }
    });
    return status(200);
  } catch {
    return status(503);
  }
}
export const maxDuration = 60;
async function settle(path: string) {
  const [, at, head, expected, hash] = path.split("/");
  const r = await verify(hash, expected, at, head);
  if (r.status !== 200 && r.status !== 400) return false;
  await del(path).catch(() => {});
  return true;
}
async function verify(
  hash: string,
  expected: string,
  at: string,
  head: string,
) {
  try {
    if (Date.now() - Number(at) > 30 * day) return status(400);
    const [network, receipt, tx] = await Promise.all([
      call("eth_chainId"),
      call("eth_getTransactionReceipt", [hash]),
      call("eth_getTransactionByHash", [hash]),
    ]);
    if (network !== chain) return status(503);
    if (!receipt || !tx?.blockHash)
      return status(Date.now() - Number(at) > day ? 400 : 202);
    if (
      receipt.status !== "0x1" ||
      receipt.transactionHash !== hash ||
      tx.hash !== hash ||
      tx.blockHash !== receipt.blockHash ||
      Number(tx.blockNumber) <= Number(head) ||
      !tx.to ||
      commitment({ ...tx, data: tx.input }) !== expected
    )
      return status(400);
    const block = await call("eth_getBlockByNumber", [tx.blockNumber, false]);
    const time = Number(block.timestamp) * 1000,
      kind = classify(tx);
    if (
      block.hash !== tx.blockHash ||
      !block.transactions.includes(hash) ||
      !Number.isSafeInteger(time) ||
      time < Number(at) - 120000 ||
      time > Number(at) + 900000 ||
      kind < 0
    )
      return status(400);
    const sender = mac("wallet/" + tx.from.toLowerCase()),
      wei = kind ? "0" : String(BigInt(tx.value));
    const path = [
      "events",
      new Date(time).toISOString().slice(0, 7),
      hash,
      time,
      kind,
      sender,
      wei,
    ].join("/");
    await put(path, "1", {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return status(200);
  } catch {
    return status(503);
  }
}
export async function GET(req: Request) {
  const days = new URL(req.url).searchParams.get("days") === "7" ? 7 : 30,
    now = Date.now(),
    rows: Entry[] = [];
  try {
    // Recover interrupted background jobs without relying on the original tab.
    const pending = await list({ prefix: "pending/", limit: 8 });
    await Promise.allSettled(pending.blobs.map((b) => settle(b.pathname)));
    // Fixed, independently checked historical batch. Never ingest by address on future reads.
    const archive: (Omit<Entry, "sender"> & { from: string })[] = JSON.parse(
      process.env.QS_VERIFIED_HISTORY || "[]",
    );
    for (const { from, ...item } of archive)
      rows.push({ ...item, sender: mac("wallet/" + from), historical: true });
    const months = new Set(
      Array.from({ length: days }, (_, i) =>
        new Date(now - i * day).toISOString().slice(0, 7),
      ),
    );
    for (const month of months) {
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: "events/" + month + "/", cursor });
        for (const b of page.blobs) {
          const [, , hash, time, kind, sender, wei] = b.pathname.split("/");
          rows.push({ hash, time: +time, kind: +kind, sender, wei });
        }
        cursor = page.cursor;
      } while (cursor);
    }
    return Response.json(aggregate(rows, days, now), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return status(503);
  }
}
