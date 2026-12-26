const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const m = require("./app/messages.json");
const base = process.env.APP_URL || "http://127.0.0.1:3219";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 890 } });
    p.setDefaultTimeout(20000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "/demo");
    for (const [i, c] of ["en", "tr", "es", "pt", "zh", "id", "ru"].entries()) {
      const tr = (k) => (i ? m[k][i - 1] : k);
      await p.click(".language summary");
      await p.click('.language button[lang="' + c + '"]');
      await p.waitForSelector('html[lang="' + c + '"]');
      await p.click(".actions button:last-child");
      await p.fill("dialog[open] .request input[inputmode=decimal]", "1.25");
      const bill = p.locator("dialog[open] .billTools");
      await bill.locator(":scope > summary").click();
      await bill.locator("input").first().fill(tr("Description"));
      await bill.locator("input[type=date]").fill("2027-01-31");
      const [file] = await Promise.all([
        p.waitForEvent("download"),
        bill.locator("button.outline").first().click(),
      ]);
      assert.match(file.suggestedFilename(), /^QS-.+\.pdf$/);
      const pdf = await require("pdf-lib").PDFDocument.load(
        require("node:fs").readFileSync(await file.path()),
      );
      assert.equal(pdf.getPageCount(), 1);
      if (process.env.SHOTS) await file.saveAs("/tmp/inv198-" + c + ".pdf");
      await p.keyboard.press("Escape");
      await p.click('[data-page="Activity"]');
      await p.waitForSelector(".historyRange");
      for (const theme of ["light", "dark"]) {
        if (
          (await p.evaluate(() => document.documentElement.dataset.theme)) !==
          theme
        )
          await p.locator(".themeControl").first().click();
        await p.waitForSelector('html[data-theme="' + theme + '"]');
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        const bg = await p
          .locator(".historyRange")
          .evaluate((n) => getComputedStyle(n).backgroundColor);
        assert.notEqual(bg, "rgb(255, 255, 255)");
        if (c === "tr" && process.env.SHOTS)
          await p.screenshot({ path: "/tmp/activity198-" + theme + ".png" });
      }
      await p.click('[data-page="Portfolio"]');
      await p.waitForSelector(".portfolioUSD");
      if (c === "tr" && process.env.SHOTS)
        await p.screenshot({ path: "/tmp/portfolio198.png" });
      await p.click('[data-page="Overview"]');
      console.log(c, "invoice / activity / portfolio OK");
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
