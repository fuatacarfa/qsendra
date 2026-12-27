const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.APP_URL || "http://127.0.0.1:3120";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const locale of ["en", "tr", "es", "pt", "zh", "id", "ru"]) {
      const p = await b.newPage({ locale, isMobile: true, hasTouch: true,
        viewport: { width: 360, height: 800 } });
      p.setDefaultTimeout(9000);
      await p.goto(base + "/demo");
      await p.waitForSelector("html[lang=" + locale + "]");
      await p.click('[data-page="Activity"]');
      const options = p.locator("select.statusChoices");
      for (const i of [1, 3, 2, 0]) {
        await options.selectOption({index:i});
        assert.equal(await options.inputValue(),["All","Pending","Confirmed","Failed"][i]);
        const rows = await p.locator(".activity button.row").count();
        assert(rows > 0);
        if (i) assert.equal(await p.locator(".activity button.row ." + ["", "Pending", "Confirmed", "Failed"][i]).count(), rows);
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await p.close();
      console.log(locale, "mobile filters passed");
    }
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(9000);
    await p.addInitScript(() => {
      const address = "0x" + "1".repeat(40);
      sessionStorage.setItem("qs-active", address);
      window.writes = 0;
      window.ethereum = { async request({ method }) {
        if (method === "eth_accounts") return [address];
        if (method === "eth_chainId") return "0x4c18";
        if (method === "eth_getBalance" && window.onlineAgain) return "0x1";
        if (method === "eth_sendTransaction") window.writes++;
        throw Error("offline");
      }};
    });
    await p.route("https://testnet.qmsscan.io/**", r => r.abort());
    await p.goto(base);
    await p.waitForSelector(".syncNotice");
    await p.locator(".syncNotice button").evaluate(button => {
      button.addEventListener("click", () => { window.onlineAgain = true; }, { once: true, capture: true });
    });
    await p.click(".syncNotice button");
    await p.waitForSelector(".syncNotice", { state: "detached" });
    assert.equal(await p.evaluate(() => window.writes), 0);
    console.log("RPC recovery passed");
  } finally { await b.close(); }
})();

// Exercise the pairing adapter without sending a proposal to a real wallet.
async function checkPairing() {
  const { EventEmitter } = require("node:events");
  const wc = new EventEmitter();
  const uri = "wc:" + "a".repeat(64) + "@2?test=1";
  let disconnected = 0;
  wc.connect = async ({ namespaces }) => {
    assert.deepEqual(namespaces.eip155.methods, ["eth_sendTransaction"]);
    assert.deepEqual(namespaces.eip155.chains, ["eip155:19480"]);
    wc.emit("display_uri", uri);
    return wc.session = { namespaces: { eip155: { accounts: ["eip155:19480:0x" + "1".repeat(40)] } } };
  };
  wc.setDefaultChain = chain => assert.equal(chain, "eip155:19480");
  wc.disconnect = async () => { disconnected++; wc.session = undefined; };
  wc.abortPairingAttempt = () => {};
  const dest = { exports: {} };
  const code = require("esbuild").buildSync({
    entryPoints: ["app/pair.ts"], platform: "node", format: "cjs",
    bundle: true, write: false, packages: "external",
  }).outputFiles[0].text;
  new Function("module", "require", "location", code)(dest, name =>
    name === "@walletconnect/universal-provider"
      ? { UniversalProvider: { init: async () => wc } } : require(name), new URL(base));
  const controller = new AbortController();
  let shown;
  const wallet = await dest.exports.pair("mock", value => { shown = value; }, controller.signal);
  assert.equal(shown, uri);
  wallet.end();
  await assert.rejects(dest.exports.pair("mock", () => controller.abort(), controller.signal));
  assert.equal(disconnected, 2);
  assert.equal(wc.listenerCount("display_uri"), 0);
  console.log("Mock WalletConnect pairing and cancellation passed");
}
checkPairing().catch(error => { console.error(error); process.exitCode = 1; });
