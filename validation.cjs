const assert = require("node:assert/strict");
const { buildSync } = require("esbuild");
const result = buildSync({
  entryPoints: ["app/payments.ts"],
  platform: "node",
  format: "cjs",
  bundle: true,
  write: false,
  packages: "external",
});
const dest = { exports: {} };
new Function("module", "require", result.outputFiles[0].text)(dest, require);
const { payment } = dest.exports;
global.location = new URL("https://example.test/");
const a = "0x" + "1".repeat(40);
const url = location.href + "?to=" + a;
assert.equal(payment(a).to, a);
assert.equal(
  payment(url + "&amount=0.000000000000000001").amount,
  "0.000000000000000001",
);
for (const invalid of [
  url + "&to=" + a,
  url + "&amount=2&amount=1",
  url + "&amount=-1",
  url + "&amount=0",
  url + "&amount=",
  url + "&amount=1e6",
  url + "&amount=0.0000000000000000001",
  url + "&other=1",
  url + "#extra",
  url.replace("example.test", "other.test"),
  "0x" + "0".repeat(40),
])
  assert.throws(() => payment(invalid));
console.log("Payment input checks passed");
require("./matches-test.cjs");
assert.equal(payment(url+"&token=USDT&amount=0.000001").token,"USDT");
for(const suffix of ["&token=USDT&token=USDC","&token=USDC&amount=0.0000001","&token=usdc","&token=OTHER","&token="])assert.throws(()=>payment(url+suffix));
