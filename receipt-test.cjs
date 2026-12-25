const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(5000);
    const click = (text) => p.getByText(text, { exact: true }).last().click();
    for (const width of [1018, 390]) {
      await p.setViewportSize({ width, height: 950 });
      await p.goto(process.env.APP_URL + "/demo");
      await p.waitForSelector(".card");
      await p.evaluate(() => document.fonts.ready);
      const card = () => p.locator(".card").boundingBox();
      const pos = await card();
      for (const tab of ["Receive", "Send"]) {
        await click(tab);
        assert.deepEqual(await card(), pos);
      }
      await click("Fill sample");
      await p.locator(".transfer .primary").click();
      await p.locator(".consent input").check();
      await click("Simulate transfer");
      await p.getByText("Simulation complete", { exact: true }).waitFor();
      const [d] = await Promise.all([
        p.waitForEvent("download"),
        click("Download receipt"),
      ]);
      assert.match(d.suggestedFilename(), /\.pdf$/);
      const txt = require("child_process").execFileSync(
        "pdftotext",
        [await d.path(), "-"],
        { encoding: "utf8" },
      );
      assert.match(txt, /SIMULATED RECEIPT/);
      assert.match(txt, /0\.01 tQMS/);
      await click("View or copy receipt");
      assert.match(
        await p.locator(".receiptText pre").textContent(),
        /SIMULATED RECEIPT/,
      );
      console.log(width, pos.y, d.suggestedFilename());
    }
  } finally {
    await b.close();
  }
})();
