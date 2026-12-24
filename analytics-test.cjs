// In-memory fixtures only. No requests to a network or a real wallet.
const assert = require("node:assert/strict");
const code = require("esbuild").buildSync({
  stdin: {
    contents:
      'export * from "./app/api/analytics/route";export * from "./app/metrics";export * from "./app/qwap"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  packages: "external",
  write: false,
}).outputFiles[0].text;
let lists = 0;
const cache = new Map();
const nextCache = {
  unstable_cache:
    (fn, [tag]) =>
    async (...args) => {
      const k = tag + JSON.stringify(args);
      if (!cache.has(k)) cache.set(k, await fn(...args));
      return cache.get(k);
    },
  revalidateTag: (tag) => {
    for (const k of cache.keys()) if (k.startsWith(tag)) cache.delete(k);
  },
};
const jobs = [];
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
            put: async (p) => paths.add(p),
            list: async ({ prefix }) => (
              lists++,
              {
                blobs: [...paths]
                  .filter((s) => s.startsWith(prefix))
                  .map((pathname) => ({ pathname })),
              }
            ),
          }
        : require(m),
);
const { POST, GET, commitment, abi, router, tokens, aggregate, day } =
  api.exports;
process.env.BLOB_READ_WRITE_TOKEN = "test";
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
global.fetch = async (_, opts) =>
  Response.json({
    result: {
      eth_chainId: "0x4c18",
      eth_blockNumber: "0x10",
      eth_getTransactionByHash: tx,
      eth_getTransactionReceipt: receipt,
      eth_getBlockByNumber: {
        hash: tx.blockHash,
        timestamp: Math.floor(Date.now() / 1000),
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
  const send = await submit();
  tx.blockNumber = "0x10";
  assert.equal(await send(), 400);
  tx.blockNumber = "0x11";
  receipt.status = "0x0";
  assert.equal(await send(), 400);
  receipt.status = "0x1";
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
  assert(initial >= 2);
  // Interrupt the background task. The next dashboard read must recover it.
  const { ticket } = await (
    await post({ digest: commitment({ ...tx, data: tx.input }) })
  ).json();
  assert.equal((await post({ ticket, hash: tx.hash })).status, 200);
  jobs.shift();
  assert.equal([...paths].filter((p) => p.startsWith("pending/")).length, 1);
  assert.equal((await (await GET(new Request(url))).json()).total, 1);
  assert.equal([...paths].filter((p) => p.startsWith("pending/")).length, 0);
  assert.equal(await send(), 200);
  tx.to = router;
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
  const a = await (await GET(new Request(url))).json();
  const before = lists;
  assert.equal((await snapshotRead(7)).total, 5);
  assert.equal(lists, before);
  assert.equal(a.wallets, 1);
  assert.equal(a.volume, "20");
  assert.deepEqual(a.counts, [2, 1, 1, 1,0]);
  assert.equal(a.total, 5);
  assert.equal(a.historical, 1);
  assert(!("sender" in a.recent[0]));
  assert.equal(aggregate([{ time: day }], 7, 10 * day).total, 0);
  console.log("Analytics checks passed");
})();
