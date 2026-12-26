const assert = require("node:assert/strict"),
  mod = { exports: {} };
new Function(
  "module",
  "require",
  require("esbuild").buildSync({
    stdin: {
      contents:
        'export * from "./app/requestAssets";export * from "./app/invoiceArchive";export * from "./app/matches";export {checkIntent} from "./app/localWallet";export {tokens} from "./app/qwap"',
      resolveDir: process.cwd(),
    },
    platform: "node",
    bundle: true,
    write: false,
    packages: "external",
  }).outputFiles[0].text,
)(mod, require);
const {
  erc,
  stables,
  transferData,
  parseArchive,
  restorePlan,
  exportInvoices,
  verifyPayment,
  rawAmount,
  checkIntent,
  tokens,
} = mod.exports;
const account = "0x" + "1".repeat(40),
  sender = "0x" + "2".repeat(40),
  hash = "0x" + "a".repeat(64),
  blockHash = "0x" + "b".repeat(64);
(async () => {
  for (const token of ["USDC", "USDT"]) {
    const to = stables[token],
      v = 1250000n,
      input = transferData(account, v);
    assert.equal(to, tokens[token]);
    assert.equal(rawAmount("1.25", token), v);
    assert.throws(() => rawAmount("1.2500000", token));
    assert.equal(checkIntent(sender, to, input, 0n).summary, "1.25 " + token);
    assert.throws(() => checkIntent(sender, to, input, 1n));
    assert.throws(() => checkIntent(sender, tokens.WETH, input, 0n));
    const tx = {
      from: sender,
      to,
      value: "0x0",
      hash,
      blockNumber: "0x7",
      blockHash,
      input,
    };
    const log = {
      address: to,
      ...erc.encodeEventLog("Transfer", [sender, account, v]),
    };
    const receipt = {
      ...tx,
      transactionHash: hash,
      status: "0x1",
      logs: [log],
    };
    const bill = {
      id: "QS-AAAAAAAA",
      amount: "1.25",
      token,
      account,
      createdAt: 500,
      date: "2026-01-01",
      due: "",
      note: "",
    };
    const { incoming, paymentCandidates, reconcile, balance } = mod.exports;
    const rows = incoming(
      [
        {
          token: { address_hash: to },
          from: { hash: sender },
          to: { hash: account },
          block_number: 7,
          transaction_hash: hash,
          method: "transfer",
          timestamp: new Date(1000).toISOString(),
          total: { value: "1250000" },
        },
      ],
      token,
    );
    const match = (b) => paymentCandidates("0x4c18", [b], rows, 2000);
    assert.equal(match(bill).length, 1);
    assert.equal(
      match({ ...bill, token: token === "USDT" ? "USDC" : "USDT" }).length,
      0,
    );
    const partial = reconcile(
      { ...bill, amount: "1.250001" },
      [{ amount: "0.000001", hash: blockHash }],
      false,
    );
    assert.equal(balance(partial).remaining, "1.25");
    assert.equal(match(partial).length, 1);
    const over = reconcile(
      partial,
      [...partial.parts, { amount: "1.250001", hash }],
      false,
    );
    assert.equal(balance(over).excess, "0.000001");
    assert.equal(over.paid, true);
    for (const row of [partial, over]) {
      const file = exportInvoices([row], account, false, "", (s) => s, "json");
      assert.deepEqual(
        restorePlan(file, account, false, []).added[0].parts,
        row.parts,
      );
      assert.throws(() =>
        restorePlan(file, account, false, [{ ...row, id: "QS-BBBBBBBB" }]),
      );
    }
    assert.throws(() =>
      parseArchive(JSON.stringify([{ ...partial, paid: true }])),
    );
    const verify = (r = {}, t = {}) =>
      verifyPayment(
        bill,
        hash,
        async (method) =>
          ({
            eth_chainId: "0x4c18",
            eth_getTransactionByHash: { ...tx, ...t },
            eth_getTransactionReceipt: { ...receipt, ...r },
            eth_getBlockByNumber: {
              transactions: [hash],
              timestamp: "0x1",
              hash: blockHash,
              number: "0x7",
            },
          })[method],
      );
    assert.equal((await verify()).from, sender);
    for (const logs of [
      [],
      [log, log],
      [{ ...log, address: sender }],
      [{ ...log, removed: true }],
      [
        {
          address: to,
          ...erc.encodeEventLog("Transfer", [sender, account, v + 1n]),
        },
      ],
    ])
      await assert.rejects(() => verify({ logs }));
    await assert.rejects(() => verify({}, { input: transferData(sender, v) }));
    await assert.rejects(() => verify({}, { value: "1" }));
    await assert.rejects(() => verify({ status: "0x0" }));
    const backup = exportInvoices(
      [{ ...bill, paid: true, linkedHash: hash }],
      account,
      false,
      "2026-01-02",
      (x) => x,
      "json",
    );
    assert.equal(
      restorePlan(backup, account, false, []).added[0].linkedHash,
      hash,
    );
    assert.equal(restorePlan(backup, account, false, [bill]).skipped, 1);
    assert.throws(() => restorePlan(backup, sender, false, []));
    assert.throws(() => restorePlan(backup, account, true, []));
    assert.throws(() =>
      restorePlan(backup.replace("19480", "1"), account, false, []),
    );
    assert.throws(() =>
      restorePlan(backup, account, false, [
        { ...bill, paid: true, id: "QS-BBBBBBBB", linkedHash: hash },
      ]),
    );
    assert.throws(() =>
      restorePlan(
        backup,
        account,
        false,
        Array.from({ length: 50 }, (_, i) => ({
          ...bill,
          id: "QS-" + String(i).padStart(8, "0"),
        })),
      ),
    );
    assert.throws(() =>
      parseArchive(JSON.stringify([{ ...bill, token: "OTHER" }])),
    );
    console.log(token, "intent, logs and archive guards passed");
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
