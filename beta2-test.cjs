const assert = require("node:assert/strict");
(async () => {
  const browser = await require("playwright").chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.env.APP_URL + "/demo");
    await p.click('[data-page="Portfolio"]');
    const nav = p.locator(".insNav button");
    await p.waitForSelector(".portfolioList .assetLine");
    assert.equal(await p.locator(".insBody").count(), 0);
    await nav.last().click();
    await p.waitForSelector(".insSplit");
    await nav.first().click();
    await p.waitForSelector(".insGraph .valueBar");
    assert.equal(await p.locator(".insights").count(), 1);
    assert.equal(
      await p
        .locator(".insGraph .valueBar")
        .first()
        .evaluate((n) => getComputedStyle(n).clipPath),
      "none",
    );
    assert.equal(await p.locator(".insGraph button").count(), 7);
    const firstDay = p.locator(".insGraph button").first();
    await firstDay.hover();
    assert.equal(await firstDay.getAttribute("aria-pressed"), "true");
    await firstDay.focus();
    await p.keyboard.press("Tab");
    assert.equal(
      await p.locator(".insGraph button").nth(1).getAttribute("aria-pressed"),
      "true",
    );
    await p.locator(".insTop button").last().click();
    assert.equal(await p.locator(".insGraph button").count(), 30);
    for (const lang of ["tr", "en", "ru", "pt", "zh", "id", "es"]) {
      await p.click(".language summary");
      await p.click("button[lang=" + lang + "]");
      for (const width of [320, 1280]) {
        await p.setViewportSize({ width, height: 920 });
        for (const theme of ["light", "dark"]) {
          await p.evaluate(
            (t) => (document.documentElement.dataset.theme = t),
            theme,
          );
          assert(
            await p
              .locator(".insights")
              .evaluate((n) => n.scrollWidth <= n.clientWidth + 1),
            lang + " " + width,
          );
          if (process.env.SNAP && lang === "tr" && theme === "dark") {
            await p.locator(".insTop button").first().click();
            await p.locator(".insGraph button").nth(3).hover();
            const snap = async (name) =>
              require("sharp")(await p.locator(".insights").screenshot())
                .webp({ quality: 92 })
                .toFile("docs/" + name + width + ".webp");
            await snap("chart");
            await nav.last().click();
            await snap("mix");
            await nav.last().click();
            await require("sharp")(await p.locator(".assetSheet").screenshot())
              .webp({ quality: 90 })
              .toFile(
                width === 1280
                  ? "docs/beta2-portfolio.webp"
                  : "docs/beta2-mobile.webp",
              );
            await nav.first().click();
          }
        }
      }
    }
    await p.locator(".assetSheet h2 button").first().click();
    assert.equal(await p.locator(".insights").count(), 0);
    await p.click('[data-page="Overview"]');
    assert.equal(await p.locator(".assetSheet").count(), 0);
    assert.deepEqual(errors, []);
    console.log("7 languages, themes, chart periods, hiding and tabs passed");
  } finally {
    await browser.close();
  }
})();
