const assert = require("node:assert/strict");
function load(path) {
  const mod = { exports: {} };
  new Function(
    "require",
    "module",
    require("esbuild").buildSync({
      entryPoints: [path],
      bundle: true,
      platform: "node",
      write: false,
    }).outputFiles[0].text,
  )(require, mod);
  return mod.exports;
}
const { history, summarize } = load("app/portfolioMetrics.ts");
const { estimateUSD, allocation } = load("app/valuation.ts");
assert.deepEqual(
  history([[1, 5], [2, 2], [2, 3], [5, -1], [3, NaN], [32, 9], null], 31),
  [[2, 3]],
);
const tx = {
  from: "a",
  time: 10,
  status: "Confirmed",
  block: 7,
  hash: "0x" + "1".repeat(64),
  amount: "1",
  fee: "0.01",
  market: {
    kind: "Liquidity",
    first: "USDC",
    second: "USDT",
    quote: "2",
    actual: true,
  },
};
const row = (id, fields) => ({ ...tx, hash: "0x" + id.repeat(64), ...fields });
const r = summarize(
  [
    tx,
    tx,
    row("2", { status: "Failed" }),
    row("3", { status: "Pending" }),
    row("4", { from: "b" }),
    row("5", { time: 2 }),
    row("6", { approval: true }),
    row("7", { market: { ...tx.market, actual: false } }),
    row("8", { market: { ...tx.market, kind: "Swap" } }),
    row("9", { block: undefined }),
  ],
  "a",
  5,
  15,
);
assert.equal(r.gas, "0.05");
assert.equal(r.count, 5);
assert.equal(r.swaps.length, 1);
assert.equal(r.flows.length, 1);
assert.deepEqual(
  r.flows[0].lines.map((l) => l.value),
  ["1.0", "2.0"],
);
const funds = [0n, 1000000n, 0n, 0n, 0n, 0n],
  pool = {
    balance: 1n,
    total: 2n,
    ratio: [2000000n, 4000000n],
    pair: ["USDC", "USDT"],
  };
assert.equal(estimateUSD(funds, [pool]), 4);
assert.deepEqual(allocation(funds, [pool]), { USDT: 3, USDC: 1 });
funds[0] = 100n;
assert.equal(estimateUSD(funds, [pool]), null);
console.log("Portfolio history, fees, LP and swaps passed");
assert.equal(r.average, "0.01");
assert.equal(summarize([{ ...tx, fee: "" }], "a", 5, 15).missing, 1);
async function receiptChecks() {
  const { verify, setInternalProvider } = load("app/payments.ts");
  const from = "0x" + "1".repeat(40),
    to = "0x" + "2".repeat(40),
    hash = tx.hash;
  const transfer = { from, to, hash, amount: "1", time: 1, status: "Pending" };
  const receipt = {
    from,
    to,
    transactionHash: hash,
    blockNumber: "0x1",
    blockHash: hash,
    gasUsed: "0x5208",
    effectiveGasPrice: "0x1",
  };
  global.window = {};
  const responses = {
    eth_accounts: [from],
    eth_chainId: "0x4c18",
    eth_getTransactionReceipt: receipt,
    eth_getTransactionByHash: {
      from,
      to,
      hash,
      value: 10n ** 18n,
      blockNumber: "0x1",
    },
    eth_getBlockByNumber: { hash, number: "0x1", timestamp: 100 },
  };
  setInternalProvider(async (method) => {
    assert(Object.hasOwn(responses, method));
    return responses[method];
  });
  await assert.rejects(verify(transfer), /mismatch/);
  receipt.status = "0x0";
  assert.equal((await verify(transfer)).status, "Failed");
  receipt.status = "0x1";
  assert.equal((await verify(transfer)).status, "Confirmed");
  receipt.blockHash = "0x" + "4".repeat(64);
  await assert.rejects(verify(transfer), /mismatch/);
  console.log("Incomplete receipt and block mismatch checks passed");
}
receiptChecks().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
const { benchmark } = load("app/poolHistory.ts");
const baseline = [100n, 100n, 10n];
assert.equal(benchmark(baseline, [200n, 200n, 20n]).vsHold, 0);
assert.equal(benchmark(baseline, [200n, 50n, 10n]).il, -0.2);
assert(Math.abs(benchmark(baseline, [200n, 50n, 10n]).vsHold + 0.2) < 1e-10);
assert(benchmark(baseline, [101n, 101n, 10n]).vsHold > 0);
assert.throws(() => benchmark(baseline, [0n, 1n, 1n]));
const {ledger}=load("app/lpLedger.ts");
const deposits=[{hash:"a",units:10n,add:true,usd:100},{hash:"b",units:10n,add:true,usd:200}];
const sale={hash:"c",units:5n,add:false,usd:90};
const result=ledger([...deposits,sale],15n,250);
assert.equal(result.realized,15);
assert.equal(result.basis,225);
assert.equal(result.unrealized,25);
assert.throws(()=>ledger(deposits,17n,200));
assert.throws(()=>ledger([sale],5n,10));
assert.throws(()=>ledger([sale,...deposits],15n,200));
assert.throws(()=>ledger([...deposits,deposits[0]],30n,200));
console.log("Average cost, partial withdrawal and incomplete LP records passed");
