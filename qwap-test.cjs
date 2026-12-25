const { AbiCoder, id, Interface } = require("ethers"),
  assert = require("node:assert/strict");
const js = require("esbuild").buildSync({
  entryPoints: ["app/qwap.ts"],
  bundle: true,
  platform: "node",
  write: false,
}).outputFiles[0].text;
const mod = { exports: {} };
new Function("require", "module", js)(require, mod);
const { plan, assets, poolFor, router } = mod.exports;
const acc = "0x" + "1".repeat(40),
  codec = AbiCoder.defaultAbiCoder(),
  enc = (type, v) => codec.encode([type], [v]);
let pair,
  approve = false, allowed = "";
global.window = {
  ethereum: {
    request: async ({ method, params }) => {
      if (method === "eth_accounts") return [acc];
      if (method === "eth_chainId") return "0x4c18";
      if (method === "eth_getBalance") return "0x200000000000000000";
      if (method === "eth_estimateGas") return "0x30000";
      assert.equal(method, "eth_call");
      const d = params[0].data.slice(0, 10);
      if (d === "0xc45a0155")
        return enc("address", "0x2654735749d263ae355565a448d75c7d4184646b");
      if (d === "0xf215bff5")
        return enc("address", "0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34");
      if (d === "0xe6a43905") return enc("address", pair.shift());
      if (d === "0x18160ddd") return enc("uint256", 2n ** 90n);
      if (d === "0x0902f1ac")
        return codec.encode(
          ["uint112", "uint112", "uint32"],
          [100000, 100000, 1],
        );
      if (d === "0xd06ca61f") return enc("uint256[]", [10000, 50000, 50000]);
      if (d === "0x70a08231" || d === "0xdd62ed3e")
        return enc("uint256", approve && d === "0xdd62ed3e" && params[0].to !== allowed ? 0 : 10n ** 25n);
      throw Error(d);
    },
  },
};
(async () => {
  let n = 0;
  for (const a of assets)
    for (const b of assets)
      if (a !== b)
        for (const l of [true, false]) {
          const direct = poolFor(a, b);
          if (l && !direct) continue;
          pair = direct ? [direct] : [poolFor(a, "tQMS"), poolFor("tQMS", b)];
          const { tx, projection } = await plan(acc, [a, b], "0.01", l);
          if (l) {
            assert(projection.minted > 0n);
            assert(projection.share > 0 && projection.share <= 1);
          }
          if (a !== b && mod.exports.tokens[a] === mod.exports.tokens[b]) {
            assert.equal(tx.to, mod.exports.tokens.WQMS);
            assert.equal(
              tx.data.slice(0, 10),
              a === "tQMS" ? "0xd0e30db0" : "0x2e1a7d4d",
            );
            n++;
            continue;
          }
          assert.equal(tx.to, router);
          assert.equal(
            tx.data.slice(0, 10),
            l
              ? [a, b].includes("tQMS")
                ? "0xf305d719"
                : "0xe8e33700"
              : a === "tQMS"
                ? "0x7ff36ab5"
                : b === "tQMS"
                  ? "0x18cbafe5"
                  : "0x38ed1739",
          );
          n++;
        }
  approve = true;
  const stable = ["USDC", "USDT"];
  for (const expected of [stable, ["USDT"], []]) {
    pair = [poolFor(...stable)];
    if (!expected.length) approve = false;
    const quote = await plan(acc, stable, "1", true);
    assert.deepEqual(quote.permissions, expected);
    assert.equal(quote.approval, expected[0] || "");
    if (expected.length) {
      assert.equal(quote.tx.to, mod.exports.tokens[expected[0]]);
      assert.equal(BigInt("0x" + quote.tx.data.slice(-64)), 1000000n);
      allowed = quote.tx.to;
    } else assert.equal(quote.tx.to, router);
  }
  approve = true;
  allowed = "";
  pair = [poolFor("USDC", "USDT")];
  const { tx } = await plan(acc, ["USDC", "USDT"], "1", false);
  assert.equal(BigInt("0x" + tx.data.slice(-64)), 1000000n);
  console.log(n, "swap/pool paths and exact allowance passed");
})();

{
  const { settled, floorLimit } = mod.exports;
  assert.equal(floorLimit(10000n, 10), 9990n);
  assert.throws(() => floorLimit(10000n, 2000));
  const pair = poolFor("USDT", "tQMS");
  for (const [kind, event, values] of [
    [
      "Swap",
      "Swap(address indexed sender,uint256,uint256,uint256,uint256,address indexed to)",
      [acc, 0, 100, 1234567, 0, acc],
    ],
    [
      "Liquidity",
      "Mint(address indexed sender,uint256,uint256)",
      [acc, 1234567, 10n ** 18n],
    ],
    [
      "Remove liquidity",
      "Burn(address indexed sender,uint256,uint256,address indexed to)",
      [acc, 1234567, 10n ** 18n, acc],
    ],
  ]) {
    const iface = new Interface(["event " + event]);
    const log = iface.encodeEventLog(iface.fragments[0], values);
    const m = { kind, first: "tQMS", second: "USDT", quote: "2.0" };
    const result = settled(m, [{ ...log, address: pair }]);
    assert.equal(result.market.quote, "1.234567");
    assert.equal(result.market.actual, true);
    if (kind !== "Swap") assert.equal(result.amount, "1.0");
    assert.deepEqual(settled(m, [{ ...log, address: acc }]), {});
  }
  console.log("Swap, mint and burn settlement and pool matching passed");
}
