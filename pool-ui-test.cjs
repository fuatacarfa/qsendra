const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 670 } });
    p.setDefaultTimeout(9000);
    const start = Date.UTC(2026, 0, 1);
    await p.route("**/api/pool-series?*", (r) => {
      const days = Number(new URL(r.request().url()).searchParams.get("days"));
      return r.fulfill({
        json: {
          start,
          end: start + days * 86400000,
          total: days * 100,
          points: Array.from({ length: days }, (_, i) => ({
            time: start + (i + 1) * 86400000,
            volume: 100,
            tvl: i === 1 ? null : 1000000 + i,
          })),
        },
      });
    });
    await p.route("**/api/analytics?*", (r) => r.fulfill({ status: 503 }));
    const fit = async (s) =>
      assert(
        await p.locator(s).evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
        s,
      );
    await p.goto(process.env.APP_URL + "/analytics");
    const card = p.locator(".poolChart");
    await card.locator(".poolPlot button").first().waitFor();
    await p.locator(".paRow .paRange button").first().click();
    await p.waitForFunction(
      () => document.querySelectorAll(".poolPlot button").length === 7,
    );
    await card.locator("select").first().selectOption("WBTC-WETH");
    await card.locator(".paRange button").last().click();
    await card.locator(".poolPlot b").first().waitFor();
    assert.equal(await card.locator(".poolPlot b").count(), 6);
    await card.locator(".poolPlot button").first().press("ArrowRight");
    assert.equal(await card.locator(".poolValue").textContent(), "—");
    for (const lang of ["tr", "en", "es", "pt", "id", "zh", "ru"]) {
      await p.click(".language summary");
      await p.click("button[lang=" + lang + "]");
      await fit(".poolChart");
    }
    await p.goto(process.env.APP_URL + "/demo");
    for (const lang of ["tr", "en", "es", "pt", "id", "zh", "ru"]) {
      await p.click(".language summary");
      await p.click("button[lang=" + lang + "]");
      await p.click(".noticeBell");
      await fit(".noticeFeed");
      await fit(".notices");
      assert(
        await p
          .locator(".notices")
          .evaluate((e) => e.clientHeight >= e.scrollHeight - 1),
      );
      await p.keyboard.press("Escape");
    }
    await p.click(".noticeBell");
    await p.click(".readAll");
    assert.equal(await p.locator(".noticeRow[data-unread=true]").count(), 0);
    await p.locator(".noticeRow").first().click();
    assert(!(await p.locator(".notices").isVisible()));
    console.log(
      "Seven languages, pool gaps, keyboard and notification feed passed",
    );
  } finally {
    await b.close();
  }
})();
