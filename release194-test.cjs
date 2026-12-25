const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const reader = await b.newPage();
    await reader.addScriptTag({ path: require.resolve("jsqr") });
    async function decode(bytes, type = "png") {
      return reader.evaluate(
        async (src) => {
          const i = new Image();
          i.src = src;
          await i.decode();
          const c = document.createElement("canvas");
          c.width = i.width;
          c.height = i.height;
          const g = c.getContext("2d");
          g.drawImage(i, 0, 0);
          return jsQR(
            g.getImageData(0, 0, c.width, c.height).data,
            c.width,
            c.height,
          )?.data;
        },
        "data:image/" + type + ";base64," + bytes.toString("base64"),
      );
    }
    const url = (process.env.APP_URL || "http://localhost:3196") + "/demo";
    for (const [width, dark] of [
      [520, true],
      [390, false],
      [320, true],
    ]) {
      const p = await b.newPage({
        locale: "tr",
        viewport: { width, height: 900 },
      });
      p.setDefaultTimeout(10000);
      await p.addInitScript(
        (v) => localStorage.setItem("qs-theme", String(v)),
        dark,
      );
      await p.goto(url);
      await p.click(".actions button:last-child");
      const panel = p.locator("dialog[open]");
      await panel.locator(".qrAmount input").fill("1,25");
      await p.waitForTimeout(450);
      if (process.env.CAPTURE)
        await panel.screenshot({ path: "/tmp/qr" + width + ".png" });
      assert(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth));
      const value = await decode(await panel.locator(".qr").screenshot());
      console.log(width, value);
      assert(
        value?.startsWith("https://qsendra.invalid/?to=0x") && value.endsWith("&amount=1.25"),
      );
      if (width === 520)
        for (let i = 0; i < 2; i++) {
          const [file] = await Promise.all([
            p.waitForEvent("download"),
            panel.locator(".qrExports button").nth(i).click(),
          ]);
          assert.equal(
            await decode(fs.readFileSync(await file.path()), "svg+xml"),
            value,
          );
        }
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
