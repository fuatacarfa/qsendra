const assert = require("node:assert/strict");
const { Interface } = require("ethers");
const code = require("esbuild").buildSync({
  stdin: {
    contents:
      'export {checkIntent} from "./app/localWallet";export {rpcRead} from "./app/network"; export {amounts} from "./app/api/analytics/amounts";export * from "./app/qwap"',
    resolveDir: __dirname,
  },
  bundle: true,
  platform: "node",
  packages: "external",
  write: false,
}).outputFiles[0].text;
const out = {};
new Function("module", "require", code)(out, require);
const { checkIntent, rpcRead, amounts, tokens, router, pools, abi } =
  out.exports;
const owner = "0x" + "1".repeat(40),
  until = Math.floor(Date.now() / 1000) + 60;
const encode = (limit, deadline, path = [tokens.tQMS, tokens.USDT]) =>
  abi.encodeFunctionData("swapExactETHForTokens", [
    limit,
    path,
    owner,
    deadline,
  ]);
const review = (data) => checkIntent(owner, router, data, 10n ** 16n);
assert.deepEqual(review(encode(4900, until)).fields, [
  ["Send", "0.01 tQMS"],
  ["Minimum received", "0.0049 USDT"],
  ["Qwap contract", router],
]);
for (const data of [
  encode(0, until),
  encode(1, 0),
  encode(1, until) + "00",
  encode(1, until, [tokens.tQMS, tokens.WQMS]),
])
  assert.throws(() => review(data));
const events = new Interface([
  "event Approval(address indexed owner,address indexed spender,uint256 value)",
  "event Swap(address indexed sender,uint256 a,uint256 b,uint256 c,uint256 d,address indexed to)",
  "event Deposit(address indexed dst,uint256 amount)",
  "event Mint(address indexed sender,uint256 a,uint256 b)",
]);
const log = (address, name, args) => ({
  address,
  ...events.encodeEventLog(name, args),
});
const pool = pools["USDT-tQMS"];
const native = log(tokens.WQMS, "Deposit", [router, 10n ** 16n]);
const swap = log(pool, "Swap", [router, 0, 10n ** 16n, 4968, 0, owner]);
assert.equal(amounts(1, [native, swap]), "0.01 tQMS → 0.004968 USDT");
assert.equal(amounts(1, [swap]), "0.01 WQMS → 0.004968 USDT");
assert.equal(
  amounts(2, [native, log(pool, "Mint", [router, 5000, 10n ** 16n])]),
  "0.005 USDT + 0.01 tQMS",
);
assert.equal(
  amounts(3, [log(tokens.USDT, "Approval", [owner, router, 5000])]),
  "0.005 USDT",
);
assert.equal(
  amounts(3, [log(tokens.USDT, "Approval", [owner, owner, 5000])]),
  undefined,
);
(async () => {
  let backup = 0,
    chain = "0x4c18";
  global.fetch = async (url, { body }) => {
    if (!url.includes("qmsscan")) throw new TypeError("offline");
    backup++;
    return Response.json({
      id: 191,
      result: JSON.parse(body).method === "eth_chainId" ? chain : null,
    });
  };
  assert.equal(await rpcRead("eth_getTransactionReceipt", ["0x0"]), null);
  assert.equal(backup, 2);
  await assert.rejects(rpcRead("eth_sendRawTransaction", []));
  assert.equal(backup, 2);
  chain = "0x1";
  await assert.rejects(rpcRead("eth_getTransactionReceipt", ["0x0"]));
  assert.equal(backup, 3);
  console.log(
    "Review, receipt amounts, fallback network and no rebroadcast passed",
  );
})();
