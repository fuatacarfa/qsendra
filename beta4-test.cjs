const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  messages = require("./app/messages.json");
const base = process.env.APP_URL;
assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      locale: "tr",
      viewport: { width: 390, height: 850 },
    });
    const snap = async (selector, name) => {
      if (process.env.SNAP)
        await require("sharp")(await p.locator(selector).first().screenshot())
          .webp({ quality: 90 })
          .toFile("docs/b4-" + name + ".webp");
    };
    const from = "0x" + "1".repeat(40),
      to = "0x" + "2".repeat(40);
    let balance = "0x0",
      estimates = 0,
      zh = false,
      heads = 0;
    p.setDefaultTimeout(14000);
    p.on("request", (r) => {
      if (r.url().includes("zh.") || r.url().includes("zh-")) zh = true;
    });
    await p.route("https://testnet.qmsscan.io/**", (r) =>
      r.fulfill({ json: { items: [] } }),
    );
    await p.route("https://rpc.testnet.qms.finance/**", (r) => {
      const { method, id } = r.request().postDataJSON();
      if (method === "eth_getBlockByNumber") heads++;
      return r.fulfill({
        json: {
          id,
          jsonrpc: "2.0",
          result:
            method === "eth_chainId"
              ? "0x4c18"
              : { number: "0x" + (153 + heads).toString(16), timestamp: Math.floor(Date.now() / 1000) },
        },
      });
    });
    await p.exposeFunction("fake", ({ method }) => {
      if (method === "eth_estimateGas") estimates++;
      return {
        eth_chainId: "0x4c18",
        eth_accounts: [from],
        eth_requestAccounts: [from],
        eth_getBalance: balance,
        eth_gasPrice: "0x3b9aca00",
        eth_estimateGas: "0x5208",
      }[method];
    });
    await p.addInitScript(
      () => (window.ethereum = { request: window.fake, on() {} }),
    );
    await p.goto(base, { waitUntil: "networkidle" });
    await p.click(".account");
    await p.click(".permissions .primary");
    await p.waitForSelector(".firstFunds");
    await p.fill("#recipient", to);
    await p.fill("#amount", "1,5abc");
    assert.equal(await p.inputValue("#amount"), "");
    await p.fill("#amount", "1,5");
    await p.waitForSelector("#sendIssue:not(:empty)");
    assert.equal(zh, false);
    const key = "Insufficient tQMS balance";
    for (const [i, l] of ["en", "tr", "es", "pt", "zh", "id", "ru"].entries()) {
      await p.evaluate((l) => {
        localStorage.setItem("qs-language", l);
        window.dispatchEvent(new Event("qs-lang"));
      }, l);
      await p.waitForFunction(
        (k) => document.querySelector("#sendIssue").innerText === k,
        i ? messages[key][i - 1] : key,
      );
    }
    assert.equal(estimates, 0);
    await p.evaluate(() => {
      localStorage.setItem("qs-language", "tr");
      window.dispatchEvent(new Event("qs-lang"));
    });
    const before = heads;
    await p.click(".networkState summary");
    await p.waitForFunction((previous) => {
      const height = document.querySelector(".networkState[open] .networkInfo b");
      return height && Number(height.textContent.slice(1)) > previous;
    }, 153 + before);
    assert(heads > before);
    await p.click(".networkState summary");
    balance = "0xde0b6b3a7640000";
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await p.waitForSelector(".firstFunds", { state: "hidden" });
    await p.click(".sendFunds button");
    await p.waitForFunction(
      () => document.querySelector("#amount").value === "0,999979",
    );
    await p.waitForTimeout(650);
    assert(estimates >= 2);
    await p.goto(base + "/unavailable-page");
    await p.waitForSelector('a[href="/demo"]');
    await p.goto(base + "/demo");
    await p.fill("#recipient", to);
    await p.fill("#amount", "1,5");
    await p.locator("#amount").blur();
    await p.waitForTimeout(800);
    await snap("section:has(#amount)", "send");
    await p.locator(".markets > button").first().click();
    await p.locator(".asset input").first().fill("1");
    await p.waitForSelector(".liveQuote");
    await p.waitForTimeout(500);
    await snap(".desk", "quote");
    await p.locator(".asset input").first().fill("999999");
    assert(await p.isDisabled(".desk .primary"));
    console.log(
      "Zero funds, 7 locales, network, MAX, fees, 404 and quotes passed",
    );
  } finally {
    await b.close();
  }
})();
