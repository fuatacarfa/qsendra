const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    const base = process.env.APP_URL || "http://127.0.0.1:3120";
    p.setDefaultTimeout(9000);
    const check = async (dark) => {
      await p.waitForSelector(dark ? ".app.dark" : ".app:not(.dark)");
      assert.equal(
        await p
          .locator(".app")
          .evaluate((el) => getComputedStyle(el).backgroundColor),
        dark ? "rgb(19, 21, 25)" : "rgb(243, 244, 246)",
      );
    };
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: 900 });
      await p.goto(base, { waitUntil: "networkidle" });
      await check(false);
      await p.getByTitle("Switch theme").click();
      await check(true);
      await p.locator(".modeTabs a").click();
      await p.waitForSelector(".card");
      await check(true);
      await p.reload();
      await check(true);
      await p.locator(".switchWallet").click();
      await p.waitForSelector(".hero");
      await check(true);
      await p.locator(".modeTabs a").click();
      await p.waitForSelector(".card");
      await p.getByTitle("Switch theme").click();
      await check(false);
      await p.locator(".switchWallet").click();
      await p.waitForSelector(".hero");
      await check(false);
      console.log(width, "theme round trip passed");
    }
  } finally {
    await b.close();
  }
})();
