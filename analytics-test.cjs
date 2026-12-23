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
const paths = new Set(),
  api = {};
new Function("module", "require", code)(api, (m) =>
  m === "@vercel/blob"
    ? {
        put: async (p) => paths.add(p),
        list: async ({ prefix }) => ({
          blobs: [...paths]
            .filter((s) => s.startsWith(prefix))
            .map((pathname) => ({ pathname })),
        }),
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
  return () => post({ ticket, hash: tx.hash }).then((r) => r.status);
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
  assert.equal(await send(), 200);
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
  const a = await (await GET(new Request(url))).json();
  assert.equal(a.wallets, 1);
  assert.equal(a.volume, "18");
  assert.deepEqual(a.counts, [1, 1, 1]);
  assert.equal(a.total, 3);
  assert(!("sender" in a.recent[0]));
  assert.equal(aggregate([{ time: day }], 7, 10 * day).total, 0);
  console.log("Analytics checks passed");
})();
