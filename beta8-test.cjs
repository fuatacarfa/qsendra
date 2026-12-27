const assert = require("node:assert/strict");
const messages = require("./app/messages.json");
(async () => {
  const b = await require("playwright").chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      ignoreHTTPSErrors: true,
      viewport: { width: 390, height: 844 },
      locale: "en",
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const snap = async (name) => {
      if (process.env.SNAP)
        await require("sharp")(await p.screenshot())
          .webp({ quality: 85 })
          .toFile("docs/b8-" + name + ".webp");
    };
    await p.goto(process.env.APP_URL + "/demo?start=empty");
    await p.waitForSelector(".firstFunds button");
    await p.fill("#amount", "1,5");
    const langs = ["en", "tr", "es", "pt", "zh", "id", "ru"];
    for (const [i, l] of langs.entries()) {
      if (i) {
        await p.click(".language summary");
        await p.click("button[lang=" + l + "]");
      }
      const key = "Insufficient tQMS balance";
      await p.waitForFunction(
        (v) => document.querySelector("#sendIssue").innerText === v,
        i ? messages[key][i - 1] : key,
      );
      assert(await p.locator(".transfer .primary").first().isDisabled());
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      if (!i) await snap("empty");
    }
    await p.click(".language summary");
    await p.click("button[lang=en]");
    await p.click(".firstFunds button");
    await p.waitForSelector(".firstFunds", { state: "detached" });
    await p.waitForSelector("#sendIssue:empty", { state: "attached" });
    await p.fill("#recipient", "0x" + "2".repeat(40));
    await p.waitForSelector(".transfer .line:has-text('Estimated total')");
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.locator("#recipient").blur();
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(400);
    await snap("send");
    await p.locator(".markets>button").last().click();
    await p.locator(".desk .asset input").first().fill("1");
    await p.waitForSelector(".desk .inputIssue:has-text('USDT')");
    assert(await p.locator(".desk .primary").last().isDisabled());
    assert.deepEqual(errors, []);
    console.log(
      "Empty wallet, 7 locales, funding, fee and second token passed",
    );
  } finally {
    await b.close();
  }
})();
