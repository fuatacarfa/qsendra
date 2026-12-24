const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    const base = process.env.APP_URL;
    for (const path of ["/", "/demo"]) {
      await p.goto(base + path);
      const foot = p.locator(".siteFooter");
      await foot.waitFor();
      assert.equal(await foot.locator("button").count(), path === "/" ? 0 : 1);
      assert.equal(await foot.locator("a").count(), path === "/" ? 9 : 8);
      if (path === "/demo")
        assert.equal(
          await foot.locator(".walletEntry").getAttribute("href"),
          "/#wallet",
        );
      for (const lang of ["tr", "es", "pt", "ru", "zh", "id", "en"]) {
        await p.click(".language summary");
        await p.click("button[lang=" + lang + "]");
        for (const width of [320, 390, 768, 900, 1440]) {
          await p.setViewportSize({ width, height: 850 });
          await p.evaluate(() => document.fonts.ready);
          assert(
            await foot.evaluate((f) =>
              [f, ...f.querySelectorAll("a,button,h3")].every(
                (e) => e.scrollWidth <= e.clientWidth + 1,
              ),
            ),
            path + lang + width,
          );
          if (lang === "tr" && [390, 1440].includes(width) && path === "/") {
            await p.click("header .flex > button[title]:not(.account)");
            await foot.screenshot({
              path: "/workspace/Footer-" + width + ".png",
            });
          }
        }
      }
      console.log(path, "passed");
    }
  } finally {
    await b.close();
  }
})();
