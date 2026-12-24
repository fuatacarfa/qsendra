import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { unstable_cache, revalidateTag } from "next/cache";
import { after } from "next/server";
import { del, list, put, get, head as blobHead } from "@vercel/blob";
import { aggregate, day, commitment, type Entry } from "../../metrics";
import { abi, router, pools, tokens } from "../../qwap";
import { rpc, chain } from "../../payments";

const mac = (data: string) =>
  createHmac("sha256", process.env.ANALYTICS_HMAC_KEY!)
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
    Object.values({ ...tokens, ...pools }).some(
      (a) => a.toLowerCase() === tx.to.toLowerCase(),
    )
  ) {
    const [spender, limit] = abi.decodeFunctionData("approve", tx.input);
    return spender.toLowerCase() === router.toLowerCase() && limit > BigInt(0)
      ? 3
      : -1;
  }
  if (tx.to.toLowerCase() === tokens.WQMS.toLowerCase()) {
    const decoded = abi.parseTransaction({ data: tx.input });
    if (
      (decoded?.name === "deposit" && BigInt(tx.value) > BigInt(0)) ||
      (decoded?.name === "withdraw" && decoded.args[0] > BigInt(0))
    )
      return 5;
    return -1;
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
  const recipient = args[args.length - 2];
  if (
    typeof recipient !== "string" ||
    recipient.toLowerCase() !== tx.from.toLowerCase()
  )
    return -1;
  const swap = name.startsWith("swapExact");
  const remove = name.startsWith("removeLiquidity");
  if (!remove && !swap && !name.startsWith("addLiquidity")) return -1;
  const path: string[] = swap
    ? args[args.length - 3]
    : args.slice(0, name.endsWith("Liquidity") ? 2 : 1);
  if (
    !path.every((a) =>
      Object.values(tokens).some((b) => a.toLowerCase() === b.toLowerCase()),
    )
  )
    return -1;
  return swap ? 1 : remove ? 4 : 2;
}
const status = (status: number) => new Response(null, { status });
const ttl = 20 * 60_000;
const budgets = new Map<string, { until: number; n: number }>();
function limited(req: Request) {
  // Vercel overwrites this header. This is an instance-local safety net.
  const ip =
    req.method +
    ":" +
    (req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "local");
  const now = Date.now();
  if (budgets.size >= 4096)
    for (const [k, v] of budgets) if (v.until <= now) budgets.delete(k);
  let v = budgets.get(ip);
  if (!v || v.until <= now) {
    if (!v && budgets.size >= 4096) return true;
    budgets.set(ip, (v = { until: now + 60000, n: 0 }));
  }
  return ++v.n > 60;
}
async function read(req: Request) {
  const reader = req.body?.getReader();
  if (!reader) throw Error();
  const bytes = new Uint8Array(1024);
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (n + value.length > bytes.length) {
      void reader.cancel().catch(() => {});
      throw Error();
    }
    bytes.set(value, n);
    n += value.length;
  }
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, n)),
  );
}
const immutable = {
  access: "private",
  addRandomSuffix: false,
  allowOverwrite: false,
} as const;
async function readClaim(path: string) {
  const data = await get(path, { access: "private" });
  if (data?.statusCode !== 200) throw Error();
  return await new Response(data.stream).json();
}
export async function POST(req: Request) {
  if (
    new URL(req.url).search ||
    req.headers.get("origin") !== "https://qsendra.vercel.app" ||
    req.headers.get("content-type") !== "application/json" ||
    Number(req.headers.get("content-length")) > 1024
  )
    return status(400);
  if (limited(req)) return status(429);
  const body = await read(req).catch(() => null);
  if (!body || typeof body !== "object") return status(400);
  const { ticket, digest, hash: raw } = body;
  try {
    if (valid(digest)) {
      const [network, head] = await Promise.all([
        call("eth_chainId"),
        call("eth_blockNumber"),
      ]);
      if (network !== chain || !Number.isSafeInteger(Number(head)))
        return status(503);
      const data = [digest, head, Date.now(), randomUUID()].join(".");
      return Response.json(
        { ticket: data + "." + mac(data) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const hash = typeof raw === "string" && raw.toLowerCase();
    if (!valid(hash) || typeof ticket !== "string") return status(400);
    const [expected, head, at, id, sig] = ticket.split(".");
    if (
      ticket.split(".").length !== 5 ||
      !valid(expected) ||
      !/^\d{13}$/.test(at) ||
      !/^[a-f0-9]{64}$/.test(sig) ||
      Date.now() - Number(at) > ttl ||
      !timingSafeEqual(
        Buffer.from(sig),
        Buffer.from(mac([expected, head, at, id].join("."))),
      )
    )
      return status(400);
    const tx = await call("eth_getTransactionByHash", [hash]);
    if (!tx) return status(202);
    try {
      if (
        tx.hash !== hash ||
        !tx.to ||
        commitment({ ...tx, data: tx.input }) !== expected ||
        classify(tx) < 0 ||
        (tx.blockNumber && Number(tx.blockNumber) <= Number(head))
      )
        return status(400);
    } catch {
      return status(400);
    }
    const path = "claims/" + at + "/" + sig;
    const job = { hash, expected, at, head };
    try {
      await put(path, JSON.stringify(job), immutable);
    } catch {
      const saved = await readClaim(path);
      if (saved.hash !== hash) return status(400);
      return status(200);
    }
    after(async () => {
      for (const delay of [0, 4000, 10000, 15000]) {
        if (delay) await new Promise((r) => setTimeout(r, delay));
        const r = await verify(hash, expected, at, head);
        if (r.status === 200 || r.status === 400) break;
      }
    });
    return status(200);
  } catch {
    return status(503);
  }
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
      return status(Date.now() - Number(at) > ttl ? 400 : 202);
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
    const time = Number(block.timestamp) * 1000;
    let kind: number;
    try {
      kind = classify(tx);
    } catch {
      return status(400);
    }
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
    try {
      await put(path, "1", immutable);
    } catch {
      await blobHead(path);
    }
    revalidateTag(statsTag, { expire: 0 });
    return status(200);
  } catch {
    return status(503);
  }
}
const statsTag = "qs-stats-v17";
const aliases: Record<string, string> = JSON.parse(
  process.env.QS_LEGACY_ALIASES || "{}",
);
export async function recover() {
  for (const prefix of ["pending/", "claims/"]) {
    let cursor: string | undefined;
    do {
      const page = await list({ prefix, cursor, limit: 100 });
      for (let i = 0; i < page.blobs.length; i += 6) {
        const results = await Promise.allSettled(
          page.blobs.slice(i, i + 6).map(async ({ pathname }) => {
            const [, at, head, expected, hash] = pathname.split("/");
            if (Date.now() - Number(at) <= ttl) return;
            const job =
              prefix === "claims/"
                ? await readClaim(pathname)
                : { hash, expected, at, head };
            const r = await verify(job.hash, job.expected, job.at, job.head);
            if (r.status === 200 || r.status === 400) await del(pathname);
          }),
        );
        if (results.some((r) => r.status === "rejected"))
          console.warn("Analytics recovery deferred a record");
      }
      cursor = page.cursor;
    } while (cursor);
  }
}
// A single read builds both windows. A new UTC date changes the key even on idle days.
const snapshot = unstable_cache(
  async (_utcDate: number) => {
    const now = Date.now(),
      rows: Entry[] = [];
    // Fixed, independently checked historical batch. Never ingest by address on future reads.
    const archive: (Omit<Entry, "sender"> & { from: string })[] = JSON.parse(
      process.env.QS_VERIFIED_HISTORY || "[]",
    );
    for (const { from, ...item } of archive)
      rows.push({ ...item, sender: mac("wallet/" + from), historical: true });
    const months = new Set(
      Array.from({ length: 30 }, (_, i) =>
        new Date(now - i * day).toISOString().slice(0, 7),
      ),
    );
    for (const month of months) {
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: "events/" + month + "/", cursor });
        for (const b of page.blobs) {
          const [, , hash, time, kind, sender, wei] = b.pathname.split("/");
          rows.push({
            hash,
            time: +time,
            kind: +kind,
            sender: aliases[sender] || sender,
            wei,
          });
        }
        cursor = page.cursor;
      } while (cursor);
    }
    return { week: aggregate(rows, 7, now), month: aggregate(rows, 30, now) };
  },
  [statsTag],
  { tags: [statsTag], revalidate: 21600 },
);

export async function GET(req: Request) {
  try {
    const query = new URL(req.url).search;
    const match = /^\?days=(7|30)(?:&page=([1-9][0-9]{0,5}))?$/.exec(query);
    if (!match) return status(400);
    const page = Number(match[2] || 1);
    if (page > 1 && limited(req)) return status(429);
    const week = match[1] === "7";

    const data = await snapshot(Math.floor(Date.now() / day));
    const view = week ? data.week : data.month;
    return Response.json(
      {
        ...view,
        recent: view.recent.slice((page - 1) * 15, page * 15),
        page,
        now: Date.now(),
      },
      {
        headers: {
          "Cache-Control": "public, max-age=0, must-revalidate",
          "Vercel-CDN-Cache-Control": "public, s-maxage=10",
          "X-Analytics-Snapshot": String(view.now),
        },
      },
    );
  } catch {
    return status(503);
  }
}
