const assert = require("node:assert/strict");
const out = {};
const js = require("esbuild").buildSync({
  entryPoints: [__dirname + "/app/matches.ts"],
  platform: "node",
  packages: "external",
  bundle: true,
  write: false,
}).outputFiles[0].text;
new Function("module", "require", js)(out, require);
const match = out.exports.paymentCandidates;
const bill = {
  id: "QS-12345678",
  account: "0x" + "1".repeat(40),
  amount: "0.01",
  createdAt: 100,
};
const tx = {
  hash: "0x" + "a".repeat(64),
  status: "Confirmed",
  to: bill.account,
  from: "0x" + "2".repeat(40),
  amount: "0.010",
  time: 120,
  block: 5,
};
const check = (rows, bills = [bill]) => match("0x4c18", bills, rows, 150);
assert.deepEqual(check([tx, tx]), [
  { invoiceId: bill.id, hash: tx.hash, ambiguous: false },
]);
for (const change of [
  { time: 99 },
  { time: 151 },
  { amount: "0.010000000000000001" },
  { approval: true },
  { status: "Pending" },
  { status: "Failed" },
  { market: {} },
  { to: tx.from },
  { from: tx.to },
  { block: undefined },
  { cancelled: true },
  { hash: "0xbad" },
])
  assert.deepEqual(check([{ ...tx, ...change }]), []);
assert.deepEqual(match("0x1", [bill], [tx], 150), []);
const other = { ...bill, id: "QS-87654321" };
assert.deepEqual(check([tx], [bill, { ...other, linkedHash: tx.hash }]), []);
assert.deepEqual(check([tx], [{ ...bill, createdAt: undefined }]), []);
for (const rows of [
  check([tx], [bill, other]),
  check([tx, { ...tx, hash: "0x" + "b".repeat(64) }]),
]) {
  assert.equal(rows.length, 2);
  assert(rows.every((r) => r.ambiguous));
}
console.log("Invoice candidate checks passed");
(async () => {
  const blockHash = "0x" + "b".repeat(64),
    hash = tx.hash;
  const data = {
    eth_chainId: "0x4c18",
    eth_getTransactionByHash: {
      ...tx,
      blockHash,
      blockNumber: "0x5",
      input: "0x",
      value: "10000000000000000",
    },
    eth_getTransactionReceipt: {
      ...tx,
      transactionHash: hash,
      blockHash,
      blockNumber: "0x5",
      status: "0x1",
    },
    eth_getBlockByNumber: {
      number: "0x5",
      hash: blockHash,
      transactions: [hash],
      timestamp: "0x1",
    },
  };
  const verify = () =>
    out.exports.verifyPayment(bill, hash, async (m) => data[m]);
  assert.equal((await verify()).from, tx.from);
  for (const [method, k, v] of [
    ["eth_getTransactionReceipt", "status", "0x0"],
    ["eth_getTransactionByHash", "value", "1"],
    ["eth_getTransactionByHash", "to", tx.from],
    ["eth_getBlockByNumber", "transactions", []],
    ["eth_getBlockByNumber", "timestamp", "0x0"],
  ]) {
    const prev = data[method][k];
    data[method][k] = v;
    await assert.rejects(verify);
    data[method][k] = prev;
  }
  data.eth_chainId = "0x1";
  await assert.rejects(verify);
  console.log("Invoice verification passed");
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
