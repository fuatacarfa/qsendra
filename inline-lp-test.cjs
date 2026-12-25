const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { AbiCoder, Transaction } = require("ethers");
const { randomUUID } = require("node:crypto");
const base = process.env.APP_URL;
assert.match(base, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
const codec = AbiCoder.defaultAbiCoder();
const enc = (type, value) => codec.encode([type], [value]);
const sent = [];
let releaseReceipt;
const receiptGate = new Promise((resolve) => {
  releaseReceipt = resolve;
});
function rpc(method, params) {
  switch (method) {
    case "eth_chainId":
      return "0x4c18";
    case "eth_getBlockByNumber":
      return { number: "0x123", timestamp: Math.floor(Date.now() / 1000) };
    case "eth_getBalance":
      return "0x8ac7230489e80000";
    case "eth_estimateGas":
      return "0x30000";
    case "eth_gasPrice":
      return "0x3b9aca00";
    case "eth_getTransactionCount":
      return "0x" + sent.length;
    case "eth_sendRawTransaction": {
      const t = Transaction.from(params[0]);
      sent.push(t);
      return t.hash;
    }
    case "eth_getTransactionReceipt": {
      const tx = sent.find((t) => t.hash === params[0]);
      return tx
        ? {
            transactionHash: tx.hash,
            status: "0x1",
            from: tx.from,
            to: tx.to,
            logs: [],
          }
        : null;
    }
    case "eth_call":
      switch (params[0].data.slice(0, 10)) {
        case "0xdd62ed3e":
          return enc("uint256", sent.length ? 2000000 : 0);
        case "0xc45a0155":
          return enc("address", "0x2654735749d263ae355565a448d75c7d4184646b");
        case "0xf215bff5":
          return enc("address", "0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34");
        case "0xe6a43905":
          return enc("address", "0x9e8529d158E1FcCF8fb4187C1c732E7aAF01Ae98");
        case "0x18160ddd":
          return enc("uint256", 100000000);
        case "0x0902f1ac":
          return codec.encode(
            ["uint112", "uint112", "uint32"],
            [500000, 10n ** 18n, 1],
          );
        case "0x70a08231":
          return enc("uint256", 2000000);
      }
  }
  return null;
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    p.setDefaultTimeout(30000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/*", async (r) => {
      const req = r.request(),
        url = req.url();
      if (url.startsWith(base + "/api/"))
        return r.fulfill({ status: 503, json: {} });
      if (url.startsWith(base + "/") && req.method() === "GET")
        return r.continue();
      if (url === "https://rpc.testnet.qms.finance/") {
        const { method, id, params } = req.postDataJSON();
        if (method === "eth_getTransactionReceipt" && sent.length === 1)
          await receiptGate;
        return r.fulfill({
          json: { id, result: rpc(method, params), jsonrpc: "2.0" },
          headers: { "Access-Control-Allow-Origin": "*" },
        });
      }
      if (url.startsWith("https://testnet.qmsscan.io/"))
        return r.fulfill({ json: { items: [] } });
      return r.abort();
    });
    await p.goto(base);
    const pw = randomUUID();
    await p.click(".startActions .primary");
    await p.click(".createChoice");
    await p.waitForSelector(".vault input[type=password]");
    for (const input of await p.locator(".vault input[type=password]").all())
      await input.fill(pw);
    await p.click(".vault .primary");
    await Promise.all([p.waitForEvent("download"), p.click(".vault .outline")]);
    await p.fill(".vault input[type=password]", pw);
    await p.click(".vault .primary");
    await p.locator(".markets>button").last().click();
    await p.locator(".asset input").first().fill("2");
    await p.click(".desk .primary");
    await p.waitForSelector(".lpReview");
    assert.equal(await p.locator(".lpReview img").count(), 2);
    assert(await p.locator(".tradePair img").evaluateAll(imgs => imgs.length === 2 && imgs.every(img => getComputedStyle(img).clipPath.startsWith("circle("))));
    assert(await p.locator(".desk").evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    assert.equal(await p.locator(".desk fieldset:visible").count(), 0);
    if (process.env.SNAP)
      await require("sharp")(await p.locator(".desk").screenshot())
        .webp({ quality: 92 })
        .toFile("docs/beta2-review.webp");
    await p.check(".desk .consent input");
    await p.click(".desk .primary");
    const check = async (label) => {
      await p.waitForSelector(
        '.desk[open] .lpSign .primary:has-text("' + label + '")',
      );
      assert.equal(await p.locator("dialog[open]").count(), 1);
      assert.equal(await p.locator(".desk>section:visible").count(), 0);
      assert(
        await p
          .locator(".desk")
          .evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
      );
    };
    const steps = p.locator(".desk[open] .depositSteps");
    await check("Sign approval");
    assert.equal(await steps.locator("li").count(), 2);
    assert.match(await steps.locator("[aria-current]").innerText(), /USDT/);
    assert.equal(sent.length, 0);
    await p.click(".lpSign .primary");
    await p.waitForSelector(".desk[open] .lpWait");
    await p.mouse.click(2, 2);
    await p.keyboard.press("Escape");
    assert(
      await p.isVisible(".desk[open] .lpWait"),
      "Approval dialog dismissed",
    );
    assert.equal(sent.length, 1);
    releaseReceipt();
    await check("Sign deposit");
    assert.match(await steps.locator("li").first().innerText(), /✓/);
    assert.match(
      await steps.locator("[aria-current]").innerText(),
      /Add liquidity/i,
    );
    assert.equal(sent.length, 1);
    await p.keyboard.press("Escape");
    await p.waitForSelector(".desk[open] .consent");
    await p.waitForSelector(".lpReview > strong");
    assert.equal(sent.length, 1);
    await p.check(".desk .consent input");
    await p.click(".desk .primary");
    await check("Sign deposit");
    await p.setViewportSize({ width: 1280, height: 880 });
    await p.waitForFunction(() => {
      const n = document.querySelector(".desk[open]");
      if (!n || n.offsetWidth !== 460) return false;
      const style = getComputedStyle(n);
      return (
        Math.abs(parseFloat(style.marginLeft) - parseFloat(style.marginRight)) <
          1 && parseFloat(style.marginLeft) > 0
      );
    });
    if (process.env.CAPTURE_LP)
      await require("sharp")(await p.locator(".desk").screenshot())
        .webp({ quality: 93 })
        .toFile("docs/lp-sign1911.webp");
    await p.click(".lpSign .primary");
    await p.waitForSelector('.txProgress[data-state="Confirmed"]');
    await p.waitForSelector(".txProgress .lpSuccess");
    assert.equal(await p.innerText(".txProgress .primary"), "Done");
    assert.deepEqual(
      sent.map((t) => t.data.slice(0, 10)),
      ["0x095ea7b3", "0xf305d719"],
    );
    assert.deepEqual(errors, []);
    console.log("Single dialog, separate signatures, cancel and retry passed");
  } catch (e) {
    console.log(await p.locator(".desk[open] [role=status]").allTextContents());
    throw e;
  } finally {
    await browser.close();
  }
})();
