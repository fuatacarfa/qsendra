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
            if (method === "eth_call") {
              const { data, to } = params[0],
                word = (n) => n.toString(16).padStart(64, "0");
              if (data.startsWith("0xdd62ed3e"))
                return (
                  "0x" + word(to.toLowerCase().startsWith("0x9e8529") ? 200 : 0)
                );
              if (window.slow) await new Promise((r) => setTimeout(r, 300));
              if (window.bad && to.toLowerCase().startsWith("0x5d138"))
                throw Error("offline");
              if (data.startsWith("0x0902f1ac"))
                return "0x" + word(1000000) + word(1000000) + word(1);
              if (data.startsWith("0x18160ddd")) return "0x" + word(1000000);
              return "0x" + word(10);
            }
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
    const tab = async (name) => p.click('[data-page="' + name + '"]');
    await p.evaluate(() => (window.slow = true));
    for (const dest of [
      "Activity",
      "Overview",
      "Contacts",
      "Overview",
      "Activity",
      "Contacts",
      "Activity",
      "Overview",
    ]) {
      await tab("Portfolio");
      assert.equal(await p.locator(".assetSheet").count(), 1);
      await tab(dest);
      assert.equal(
        await p.locator(".assetSheet,.portfolioList,.walletAccess").count(),
        0,
      );
      assert.equal(
        await p.locator('[data-page="' + dest + '"].active').count(),
        1,
      );
    }
    await p.waitForTimeout(400);
    assert.equal(await p.locator(".assetSheet").count(), 0);
    await p.evaluate(() => (window.slow = false));
    await tab("Portfolio");
    const refresh = p.locator(".assetSheet h2 button").last();
    await p.waitForSelector(".assetSheet h2 button:last-child:enabled");
    assert.equal(await p.locator(".assetLine").count(), 6);
    const total = await p.innerText(".portfolioAmount strong");
    assert(total.includes("$"), total);
    await p.evaluate(() => (window.bad = true));
    await refresh.click();
    await p.waitForSelector(".portfolioWarning span");
    assert.equal(await p.innerText(".portfolioAmount strong"), total);
    assert.equal(
      await p.locator(".assetLine b").filter({ hasText: "—" }).count(),
      0,
    );
    await tab("Contacts");
    await tab("Portfolio");
    await p.waitForSelector(".portfolioWarning");
    assert.equal(
      await p
        .locator(".assetLine b")
        .filter({ hasText: "Kullanılamıyor" })
        .count(),
      1,
    );
    await p.evaluate(() => (window.bad = false));
    await refresh.click();
    await p.waitForSelector(".portfolioWarning", { state: "hidden" });
    assert.equal(await p.innerText(".portfolioAmount strong"), total);
    console.log(
      "Eight tab cycles, delayed reads, partial outage and recovery passed",
    );
    await p.click(".account");
    await p.click(".walletAccess summary");
    const revoke = p.locator(".walletAccess div button").first();
    await revoke.waitFor();
    assert.equal(await p.locator(".walletAccess div button").count(), 1);
    await revoke.click();
    const heights = await p
      .locator(".decision,.decision button")
      .evaluateAll((ns) => ns.map((n) => n.offsetHeight));
    assert(
      heights[0] < 640 && heights.slice(1).every((h) => h >= 44 && h < 84),
      String(heights),
    );
    assert.equal(await p.locator(".decision dd").count(), 4);
    if (process.env.SHOTS)
      await p.locator(".decision").screenshot({ path: "/tmp/revoke199.png" });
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
