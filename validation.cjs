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

// All literal UI translation calls and the shared wallet errors need six translations.
{
 const fs=require("node:fs"),messages=require("./app/messages.json");
 for(const [key,labels] of Object.entries(messages))assert(labels.length===6&&labels.every(s=>s.trim()),key)
 for(const path of fs.readdirSync("app",{recursive:true}).filter(p=>/\.tsx?$/.test(p))){
  const source=fs.readFileSync("app/"+path,"utf8")
  for(const [,label] of source.matchAll(/\btr\(\s*["`]([^"`]+)["`]/g))
   if(!label.includes("${"))assert(Object.hasOwn(messages,label.trim().replace(/\s+/g," ")),path+": "+label)
 }
 for(const k of ["Insufficient tQMS balance","QMS RPC unavailable","Insufficient balance for amount and network fee.","Not enough liquidity.","Invalid network response. Please try again."])assert(messages[k],k)
}
