const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 720 },
    });
    page.setDefaultTimeout(7000);
    const base = process.env.APP_URL || "http://localhost:4016";
    const address = "0x" + "3".repeat(40);
    await page.goto(base + "/?to=" + address + "&amount=1248.5");
    await page.waitForSelector(".incoming");
    assert((await page.innerText(".incoming")).includes(address));
    assert(await page.locator("link[rel=manifest]").count());
    await page.goto(base + "/demo");
    for (const code of ["tr", "es", "pt", "zh", "id", "ru", "en"]) {
      await page.click(".language summary");
      await page.click("button[lang=" + code + "]");
      await page.click('[data-page="Portfolio"]');
      await page.waitForSelector('.assetLine b:not(:text("—"))');
      if (code === "tr")
        assert.match(await page.innerText(".assetSheet"), /1\.248,50/);
      assert(
        await page
          .locator(".assetSheet")
          .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
      );
      await page.click('[data-page="Overview"]');
    }
    await page.click(".actions button:last-child");
    await page.fill("dialog[open] .request input", "1.23");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText("Invoice · QR").click(),
    ]);
    const svg = fs.readFileSync(await download.path(), "utf8");
    assert(
      svg.includes("1.23 tQMS") &&
        svg.includes("Simulation") &&
        svg.includes("<path"),
    );
    assert(
      await page.evaluate(
        (s) =>
          !new DOMParser()
            .parseFromString(s, "image/svg+xml")
            .querySelector("parsererror"),
        svg,
      ),
    );
    console.log(
      "Payment preview, manifest, seven portfolio languages at 320px and QR invoice passed",
    );
  } finally {
    await browser.close();
  }
})();
