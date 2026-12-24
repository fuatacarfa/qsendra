const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(7000);
    for (const width of [1440, 390]) {
      await p.setViewportSize({ width, height: 940 });
      await p.goto(process.env.APP_URL);
      for (const mode of ["QMS Testnet", "Simulation", "QMS Testnet"]) {
        await p.locator(".modeTabs strong", { hasText: mode }).waitFor();
        await p.evaluate(() => document.fonts.ready);
        assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
        assert.equal(
          await p
            .locator(".app")
            .evaluate((e) => getComputedStyle(e).backgroundColor),
          "rgb(233, 237, 242)",
        );
        await p.screenshot({
          path:
            "/tmp/qs-modes-" +
            (mode === "Simulation" ? "demo" : "home") +
            width +
            ".png",
        });
        if (mode === "Simulation") await p.locator(".modeTabs a").click();
        else {
          assert.equal(await p.locator(".modeTabs a").count(), 0);
          await p.locator("a.demoCTA").click();
        }
      }
      console.log("passed", width);
    }
  } finally {
    await b.close();
  }
})();
