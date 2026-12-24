const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const base = process.env.APP_URL || "http://localhost:3120";
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const locale of ["tr", "en", "zh", "id", "ru", "pt", "es"]) {
      const p = await b.newPage({
        locale,
        isMobile: true,
        hasTouch: true,
        viewport: { width: 360, height: 800 },
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/api/analytics?*", (r) =>
        r.fulfill({
          json: {
            now: Date.now(),
            start: Date.now() - 30 * 86400000,
            daily: Array(30).fill(0),
            counts: [16, 0, 0, 0, 0, 0],
            total: 16,
            wallets: 1,
            volume: "1",
            historical: 0,
            page: 1,
            recent: [],
          },
        }),
      );
      for (const route of ["/security", "/", "/demo", "/analytics"]) {
        await p.goto(base + route, { waitUntil: "domcontentloaded" });
        await p.waitForSelector("html[lang=" + locale + "]", { timeout: 5000 });
        if (route === "/security") {
          await p.waitForSelector("#report a");
          const links = p.locator("#report a");
          assert.equal(await links.count(), 2);
          await p.evaluate(() => document.fonts.ready);
          const [x, github] = await links.evaluateAll((nodes) =>
            nodes.map((node) => node.getBoundingClientRect().toJSON()),
          );
          assert.equal(x.top, github.top);
          assert(x.right < github.left && github.right <= 360);
          assert(x.height >= 44 && github.height >= 44);
          assert.equal(
            (await p.locator("#report h2").innerText()).trim() ===
              "Report a vulnerability",
            locale === "en",
          );
        }
        await p.waitForTimeout(230);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          locale + route,
        );
      }
      assert.deepEqual(errors, []);
      await p.close();
      console.log(locale, "mobile OK");
    }
  } finally {
    await b.close();
  }
})();
