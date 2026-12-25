// In-memory fixtures only. No requests to a network or a real wallet.
const assert = require("node:assert/strict");
const code = require("esbuild").buildSync({
  stdin: {
    contents:
      'export * from "./app/api/analytics/service";export * from "./app/metrics";export * from "./app/qwap"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  packages: "external",
  write: false,
}).outputFiles[0].text;
let lists = 0,
  pause = false,
  resumed = false;
const cache = new Map();
const nextCache = {
  unstable_cache:
    (fn, [tag, ...parts]) =>
    async (...args) => {
      const k = tag + JSON.stringify([parts, args]);
      if (!cache.has(k)) cache.set(k, await fn(...args));
      return cache.get(k);
    },
  revalidateTag: (tag) => {
    for (const k of cache.keys()) if (k.startsWith(tag)) cache.delete(k);
  },
};
const jobs = [],
  values = new Map();
const paths = new Set(),
  api = {};
new Function("module", "require", code)(api, (m) =>
  m === "next/cache"
    ? nextCache
    : m === "next/server"
      ? { after: (job) => jobs.push(job) }
      : m === "@vercel/blob"
        ? {
            del: async (p) => paths.delete(p),
            put: async (p, v, options) => {
              if (p === "maintenance/recovery.json") {
                values.set(p, v);
                return;
              }
              assert.equal(options.allowOverwrite, false);
              if (paths.has(p)) throw Error();
              paths.add(p);
              values.set(p, v);
            },
            get: async (p) =>
              !values.has(p)
                ? null
                : {
                    statusCode: 200,
                    stream: new Response(values.get(p)).body,
                  },
            head: async (p) => {
              assert(paths.has(p));
            },
            list: async ({ prefix, cursor }) => {
              if (pause && prefix === "pending/") {
                pause = false;
                const now = Date.now();
                Date.now = () => now + 35000;
                return { blobs: [], cursor: "second-page" };
              }
              if (cursor === "second-page") resumed = true;
              return (
                lists++,
                {
                  blobs: [...paths]
                    .filter((s) => s.startsWith(prefix))
                    .map((pathname) => ({ pathname })),
                }
              );
            },
          }
        : require(m),
);
const { POST, GET, recover, commitment, abi, router, tokens, aggregate, day } =
  api.exports;
process.env.ANALYTICS_HMAC_KEY = "test";
const tx = {
  from: "0x" + "1".repeat(40),
  to: "0x" + "2".repeat(40),
  value: "0x12",
  input: "0x",
  hash: "0x" + "3".repeat(64),
  blockHash: "0x" + "4".repeat(64),
  blockNumber: "0x11",
};
const receipt = {
  transactionHash: tx.hash,
  status: "0x1",
  blockHash: tx.blockHash,
};
const minedAt = Math.floor(Date.now() / 1000);
global.fetch = async (_, opts) =>
  Response.json({
    result: {
      eth_chainId: "0x4c18",
      eth_blockNumber: "0x10",
      eth_getTransactionByHash: tx,
      eth_getTransactionReceipt: receipt,
      eth_getBlockByNumber: {
        hash: tx.blockHash,
        timestamp: minedAt,
        transactions: [tx.hash],
      },
    }[JSON.parse(opts.body).method],
  });
const url = "https://qsendra.vercel.app/api/analytics";
const post = (body) =>
  POST(
    new Request(url, {
      method: "POST",
      headers: {
        origin: new URL(url).origin,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
const submit = async () => {
  const { ticket } = await (
    await post({ digest: commitment({ ...tx, data: tx.input }) })
  ).json();
  return async () => {
    const r = await post({ ticket, hash: tx.hash });
    if (r.status !== 200) return r.status;
    await jobs.shift()();
    return [...paths].some(
      (p) => p.startsWith("events/") && p.includes(tx.hash),
    )
      ? 200
      : 400;
  };
};
(async () => {
  assert.equal((await post({ hash: tx.hash })).status, 400);
  let send = await submit();
  tx.blockNumber = "0x10";
  assert.equal(await send(), 400);
  tx.blockNumber = "0x11";
  receipt.status = "0x0";
  assert.equal(await send(), 400);
  receipt.status = "0x1";
  send = await submit();
  tx.value = "0x1";
  assert.equal(await send(), 400);
  tx.value = "0x12";
  const snapshotRead = async (days) =>
    (await GET(new Request(url + "?days=" + days))).json();
  assert.equal((await snapshotRead(30)).total, 0);
  const initial = lists;
  for (let i = 0; i < 100; i++)
    assert.equal((await snapshotRead(i % 2 ? 7 : 30)).total, 0);
  assert.equal(lists, initial);
  assert(initial >= 1);
  assert.equal((await GET(new Request(url + "?days=7&extra=1"))).status, 400);
  assert.equal(
    (
      await post({
        digest: commitment({ ...tx, data: tx.input }),
        extra: "ü".repeat(700),
      })
    ).status,
    400,
  );
  const { ticket } = await (
    await post({ digest: commitment({ ...tx, data: tx.input }) })
  ).json();
  const count = paths.size;
  assert.equal(
    (await post({ ticket, hash: "0x" + "a".repeat(64) })).status,
    400,
  );
  assert.equal(paths.size, count);
  assert.equal((await post({ ticket, hash: tx.hash })).status, 200);
  assert.equal((await post({ ticket, hash: tx.hash })).status, 200);
  assert.equal(jobs.length, 1);
  jobs.shift();
  assert.equal((await snapshotRead(30)).total, 0);
  const realNow = Date.now;
  Date.now = () => realNow() + 21 * 60000;
  await recover();
  assert.equal(
    JSON.parse(values.get("maintenance/recovery.json")).complete,
    true,
  );
  Date.now = realNow;
  assert.equal((await snapshotRead(30)).total, 1);
  assert.equal(await send(), 200);
  tx.to = router;
  tx.input = abi.encodeFunctionData("factory", []);
  assert.equal(await (await submit())(), 400);
  for (const [i, method, args] of [
    [5, "swapExactETHForTokens", [1, [tokens.tQMS, tokens.USDT], tx.from, 100]],
    [6, "addLiquidityETH", [tokens.USDT, 1, 1, 1, tx.from, 100]],
  ]) {
    receipt.transactionHash = tx.hash = "0x" + String(i).repeat(64);
    tx.input = abi.encodeFunctionData(method, args);
    assert.equal(await (await submit())(), 200);
  }
  tx.to = tokens.USDT;
  receipt.transactionHash = tx.hash = "0x" + "7".repeat(64);
  tx.input = abi.encodeFunctionData("approve", [tx.from, 50]);
  assert.equal(await (await submit())(), 400);
  tx.input = abi.encodeFunctionData("approve", [router, 50]);
  assert.equal(await (await submit())(), 200);
  const imported = {
    hash: tx.hash,
    from: tx.from,
    time: Date.now(),
    kind: 3,
    wei: "0",
  };
  process.env.QS_VERIFIED_HISTORY = JSON.stringify([
    imported,
    { ...imported, hash: "0x" + "8".repeat(64), kind: 0, wei: "2" },
  ]);
  const a = await (await GET(new Request(url + "?days=30"))).json();
  const before = lists;
  assert.equal((await snapshotRead(7)).total, 5);
  assert.equal(lists, before);
  assert.equal(a.wallets, 1);
  assert.equal(a.volume, "20");
  assert.deepEqual(a.counts, [2, 1, 1, 1, 0, 0]);
  assert.equal(a.total, 5);
  assert.equal(a.historical, 1);
  assert(!("sender" in a.recent[0]));
  assert.equal(aggregate([{ time: day }], 7, 10 * day).total, 0);
  cache.clear();
  process.env.QS_VERIFIED_HISTORY = JSON.stringify(
    Array.from({ length: 32 }, (_, i) => ({
      ...imported,
      hash: "0x" + (i + 100).toString(16).padStart(64, "0"),
    })),
  );
  const first = await snapshotRead(30);
  assert.equal(first.previous.length,30);
  assert.equal((await snapshotRead(7)).previous.length,7);
  const reads = lists;
  const second = await snapshotRead("30&page=2");
  const third = await snapshotRead("30&page=3");
  const filtered = await snapshotRead("30&kind=0");
  assert.equal(filtered.total,first.total);
  assert.equal(filtered.recent.length,Math.min(first.counts[0],15));
  assert(filtered.recent.every(r=>r.kind===0));
  assert.equal((await GET(new Request(url+"?days=30&kind=6"))).status,400);
  assert.equal(first.recent.length, 15);
  assert.equal(second.recent.length, 15);
  assert.equal(third.recent.length, first.total - 30);
  assert.equal(
    new Set(
      [...first.recent, ...second.recent, ...third.recent].map((x) => x.hash),
    ).size,
    first.total,
  );
  assert.equal(lists, reads);
  for (const invalid of ["0", "-1", "01", "1&extra=1", "2&page=3"])
    assert.equal(
      (await GET(new Request(url + "?days=30&page=" + invalid))).status,
      400,
    );
  pause = true;
  await recover();
  Date.now = realNow;
  assert.equal(
    JSON.parse(values.get("maintenance/recovery.json")).cursor,
    "second-page",
  );
  await recover();
  assert(resumed);
  assert.equal(
    JSON.parse(values.get("maintenance/recovery.json")).complete,
    true,
  );
  console.log("Analytics checks passed");
})();
