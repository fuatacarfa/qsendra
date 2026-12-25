const assert = require("node:assert/strict");
const { Wallet, Transaction, keccak256 } = require("ethers");
const js = require("esbuild").buildSync({
  stdin: {
    contents:
      'export {provider} from "./app/localWallet";export {setInternalProvider,verify} from "./app/payments";export {proposal,replace} from "./app/replace";export {health} from "./app/network";',
    resolveDir: __dirname,
  },
  platform: "node",
  format: "cjs",
  bundle: true,
  packages: "external",
  write: false,
}).outputFiles[0].text;
const mod = { exports: {} };
new Function("require", "module", js)(require, mod);
const { provider, setInternalProvider, verify, proposal, replace, health } =
  mod.exports;
const w = Wallet.createRandom();
global.window = {};
const row = {
  from: w.address,
  hash: "0x" + "a".repeat(64),
  to: "0x" + "2".repeat(40),
  data: "0x",
  value: "0x1",
  status: "Pending",
  time: Date.now(),
  amount: "0.000000000000000001",
};
const old = {
  ...row,
  blockNumber: null,
  gas: "0x5208",
  gasPrice: "0x64",
  nonce: "0x7",
  type: "0x0",
  input: row.data,
};
let sent = [],
  prompts = 0,
  stale = false,
  mined = null;
global.fetch = async (url, { body }) => {
  const { id, method, params } = JSON.parse(body);
  let result = {
    eth_chainId: "0x4c18",
    eth_getBlockByNumber: {
      number: "0x1",
      timestamp: Math.floor(Date.now() / 1000) - (stale ? 300 : 0),
    },
    eth_getTransactionByHash: old,
    eth_estimateGas: "0x5208",
    eth_getTransactionCount: "0x7",
    eth_gasPrice: "0x64",
    eth_getBalance: "0x1000000000000",
    eth_getTransactionReceipt:
      mined?.transactionHash === params[0] ? mined : null,
  }[method];
  if (method === "eth_sendRawTransaction") {
    sent.push(Transaction.from(params[0]));
    result = keccak256(params[0]);
  }
  assert.notEqual(result, undefined, method);
  return { ok: true, json: async () => ({ result, id }) };
};
setInternalProvider(
  provider(w.address, async (review) => {
    prompts++;
    return review.sign(w, () => true);
  }),
);
(async () => {
  assert.equal(health(1000, 45999), "Active");
  assert.equal(health(1000, 46000), "Slow");
  assert.equal(health(1000, 121000), "Stalled");
  for (const cancel of [false, true]) {
    const p = await proposal(row, cancel);
    const hash = await replace(row, p);
    const t = sent.at(-1);
    assert.equal(t.hash, hash);
    assert.equal(t.nonce, 7);
    assert.equal(t.gasPrice, 125n);
    assert.equal(t.to, cancel ? w.address : row.to);
    assert.equal(t.value, cancel ? 0n : 1n);
    if (cancel) {
      mined = {
        transactionHash: hash,
        from: w.address,
        to: w.address,
        status: "0x1",
        blockNumber: "0x2",
      };
      assert(
        (await verify({ ...row, hash, cancelling: true, previous: row.hash }))
          .cancelled,
      );
      mined = null;
    }
  }
  const p = await proposal(row, true);
  mined = { transactionHash: row.hash };
  await assert.rejects(replace(row, p));
  mined = null;
  stale = true;
  await assert.rejects(proposal(row, true));
  assert.equal(prompts, 2);
  assert.equal(sent.length, 2);
  console.log(
    "Local nonce, fee, cancellation receipt, race and stale network passed",
  );
})();
