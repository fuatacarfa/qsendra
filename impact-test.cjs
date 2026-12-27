const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 760 } });
    p.setDefaultTimeout(7000);
    const url = (process.env.APP_URL || "http://localhost:3120") + "/demo";
    let unknown = false;
    await p.route(url, (r) =>
      r.fulfill({
        contentType: "text/html",
        body: fs
          .readFileSync("public/simulation.html", "utf8")
          .replace(/impact:[a-zA-Z_$][\w$]*,approval:/g, (match) =>
            unknown ? "impact:null,approval:" : match,
          )
          .replace('"WQMS"?"2000000":"1000000"', '"WQMS"?"100":"50"'),
      }),
    );
    for (const [amount, warning, extra, locale = "en"] of [
      ["1", 0, 0],
      ["5", 1, 0],
      ["20", 1, 1],
      ...["en", "tr", "es", "pt", "zh", "id", "ru"].map((lang) => [
        "2",
        1,
        1,
        lang,
      ]),
    ]) {
      unknown = amount === "2";
      if (unknown)
        await p.evaluate(
          (lang) => localStorage.setItem("qs-language", lang),
          locale,
        );
      await p.goto(url);
      await p.waitForSelector("html[lang=" + locale + "]");
      await p.locator(".markets>button").first().click();
      await p.locator(".asset input").first().fill(amount);
      await p.waitForFunction(
        () => document.querySelectorAll(".asset input")[1].value,
      );
      await p.click(".desk .primary");
      await p.waitForSelector(".desk .consent");
      assert.equal(await p.locator(".impactWarning").count(), warning);
      assert.equal(await p.locator(".impactConfirm").count(), extra);
      if (unknown) {
        assert(
          await p
            .locator(".desk")
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
        );
        assert.equal(
          (await p.locator(".impactWarning").innerText()).includes(
            "unavailable",
          ),
          locale === "en",
        );
      }
      if (unknown && locale === "en")
        assert.match(
          await p.locator(".impactWarning").innerText(),
          /unavailable/,
        );
      await p.locator(".desk .consent input").last().check();
      assert.equal(await p.locator(".desk .primary").isDisabled(), !!extra);
      if (extra) {
        await p.check(".impactConfirm input");
        assert(await p.locator(".desk .primary").isEnabled());
      }
      console.log("price impact", locale, amount, warning, extra);
    }
  } finally {
    await b.close();
  }
})();
