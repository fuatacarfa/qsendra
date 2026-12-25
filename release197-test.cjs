const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const base = process.env.APP_URL;
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const hash = "0x" + "a".repeat(64),
      from = "0x" + "1".repeat(40),
      to = "0x" + "2".repeat(40),
      blockHash = "0x" + "b".repeat(64);
    const p = await b.newPage({
      viewport: { width: 390, height: 860 },
      locale: "tr",
      ignoreHTTPSErrors: true,
    });
    p.setDefaultTimeout(24000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let mismatch = false;
    await p.route("https://rpc.testnet.qms.finance/**", (r) => {
      const { method, id } = r.request().postDataJSON();
      return r.fulfill({
        json: {
          jsonrpc: "2.0",
          id,
          result:
            method === "eth_chainId"
              ? "0x4c18"
              : method === "eth_getBlockByNumber"
                ? { number: "0xab", timestamp: Math.floor(Date.now() / 1000) }
                : method === "eth_getTransactionByHash"
                  ? { hash, from, to, blockHash, value: "0x2386f26fc10000" }
                  : {
                      from,
                      to,
                      blockHash,
                      transactionHash: mismatch ? blockHash : hash,
                      status: "0x1",
                    },
        },
      });
    });
    await p.goto(base + "/verify#" + hash);
    await p.waitForSelector(".verifyBox code");
    assert.match(await p.innerText(".verifyBox"), /0.01 tQMS/);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.SHOTS)
      await p.screenshot({ path: "/tmp/verify197.png", fullPage: true });
    mismatch = true;
    await p.click(".verifyBox button.primary");
    await p.waitForSelector(".verifyBox code", { state: "detached" });
    await p.waitForFunction(
      () => document.querySelector("h2").textContent.length > 1,
    );
    await p.route("https://testnet.qmsscan.io/**", (r) =>
      r.fulfill({ json: { items: [] } }),
    );
    await p.addInitScript(
      ({ from, hash }) => {
        sessionStorage.setItem("qs-active", from);
        window.sent = [];
        window.ethereum = {
          request: async ({ method, params }) => {
            if (method === "eth_accounts") return [from];
            if (method === "eth_chainId") return "0x4c18";
            if (method === "eth_getBalance") return "0x2386f26fc10000";
            if (method === "eth_call") return "0x" + "1".padStart(64, "0");
            if (method === "eth_estimateGas") return "0x10000";
            if (method === "eth_gasPrice") return "0x10";
            if (method === "eth_sendTransaction") {
              window.sent.push(params[0]);
              return hash;
            }
            throw Error(method);
          },
        };
      },
      { from, hash },
    );
    await p.goto(base);
    await p.click('[data-page="Portfolio"]');
    await p.click(".permissions summary");
    await p.click(".permissions > button");
    const revoke = p.locator(".permissions div button").first();
    if(process.env.SHOTS){await revoke.waitFor();await p.locator(".permissions").screenshot({path:"/tmp/permissions197.png"})}
    await revoke.click();
    await p.click(".decision .outline");
    assert.equal(await p.evaluate(() => window.sent.length), 0);
    await revoke.click();
    await p.click(".decision .primary");
    await p.waitForFunction(() => window.sent.length === 1);
    const [tx] = await p.evaluate(() => window.sent);
    assert.equal(
      tx.data,
      "0x095ea7b3" +
        "59ca63b6c1e0b42377edb27d93aa9c1a211f1cb1".padStart(64, "0") +
        "0".repeat(64),
    );
    assert.equal(tx.value, "0x0");
    assert.deepEqual(errors, []);
    console.log(
      "Verified receipt, rejected mismatched hash and checked cancel/revoke without a live wallet",
    );
  } finally {
    await b.close();
  }
})();
