const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = process.env.APP_URL || "http://127.0.0.1:3120";
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    p.on("pageerror", (e) => console.log("ERROR", e.message));
    p.setDefaultTimeout(12000);
    const click = (s) => p.locator(s).first().click();
    const choose = async (code) => {
      await click(".language summary");
      await click('.language button[lang="' + code + '"]');
      await p.waitForSelector('html[lang="' + code + '"]');
    };
    const testLayout = async (label) => {
      const w = await p.evaluate(() => document.body.scrollWidth - innerWidth);
      assert.ok(w <= 0, label + " overflow " + w);
    };
    await p.goto(base + "/demo.html");
    assert.equal(new URL(p.url()).pathname, "/demo");
    assert.equal(await p.innerText(".language summary"), "EN");
    assert.deepEqual(await p.locator(".language button").allTextContents(), [
      "English",
      "Türkçe",
      "Español",
      "Português",
      "简体中文",
      "Bahasa Indonesia",
      "Русский",
    ]);
    for (const c of ["tr", "zh", "ru", "es", "pt", "id", "en"]) {
      await choose(c);
      for (const width of [320, 390, 1440]) {
        await p.setViewportSize({ width, height: 940 });
        await testLayout(c + width);
        if (process.env.PICS && ["ru", "tr"].includes(c))
          await p.screenshot({ path: "/tmp/" + c + width + ".png" });
      }
      await click(".sample");
      await click(".transfer .primary");
      assert.ok(await p.locator(".review .primary").isDisabled());
      await click(".consent input");
      await click(".review .primary");
      await p.waitForSelector('dialog a[download$=".pdf"]');
      const [d] = await Promise.all([
        p.waitForEvent("download"),
        click("dialog a[download]"),
      ]);
      const path = await d.path();
      const text = require("child_process").execFileSync(
        "pdftotext",
        [path, "-"],
        { encoding: "utf8" },
      );
      if (process.env.PICS) await d.saveAs("/tmp/" + c + ".pdf");
      console.log(
        c,
        await p.innerText("dialog h2"),
        text.replace(/\s+/g, " ").slice(0, 104),
      );
      assert.ok(text.includes((0.01).toLocaleString(c) + " tQMS"), c);
      await p.keyboard.press("Escape");
      await p.waitForSelector("dialog", { state: "hidden" });
    }
    await choose("tr");
    await click(".modeTabs a");
    await p.waitForSelector(".hero");
    await p.waitForSelector("html[lang=tr]");
    await p.goto(base + "/docs");
    await p.getByText("Kullanım kılavuzu").first().waitFor();
    await p.goto(base + "/demo");
    await p.getByText("Örnek doldur").waitFor();
    console.log("modes, docs and storage passed");
  } finally {
    await b.close();
  }
})();
