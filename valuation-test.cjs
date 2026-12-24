const assert = require("node:assert/strict");
const code = require("esbuild").buildSync({
  entryPoints: ["app/valuation.ts"],
  bundle: true,
  platform: "node",
  write: false,
}).outputFiles[0].text;
const mod = { exports: {} };
new Function("require", "module", code)(require, mod);
const { estimateUSD } = mod.exports;
const native = 10n ** 18n;
const holdings = [native, 1000000n, 0n, 0n, native, 0n];
const pool = {
  pair: ["USDT", "tQMS"],
  ratio: [50000000n, 100n * native],
  balance: 10n,
  total: 100n,
};
assert.equal(estimateUSD(holdings, [pool]), 12);
assert.equal(estimateUSD(holdings, []), null);
assert.equal(
  estimateUSD(
    holdings.map(() => 0n),
    [],
  ),
  0,
);
assert.equal(
  estimateUSD(
    [...holdings.slice(0, 2), native, 100000000n, native, 1000000n],
    [
      pool,
      {
        ...pool,
        pair: ["WETH", "tQMS"],
        ratio: [native, 10n * native],
        balance: 0n,
      },
      {
        ...pool,
        pair: ["WBTC", "tQMS"],
        ratio: [100000000n, 1000n * native],
        balance: 0n,
      },
    ],
  ),
  518,
);
console.log("Portfolio pricing, LP shares and unavailable rates passed");
