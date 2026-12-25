const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const pages = await Promise.all(
      ["", "/demo"].map(async (path) => {
        const p = await b.newPage();
        await p.goto(process.env.APP_URL + path, { waitUntil: "networkidle" });
        assert.equal(await p.locator("header .network").count(), 0);
        assert.equal(
          await p
            .locator(".modeTabs")
            .getByText("QMS Testnet", { exact: true })
            .count(),
          1,
        );
        return p;
      }),
    );
    const errors = [];
    for (const lang of ["tr", "ru", "es", "pt", "zh", "id", "en"]) {
      await Promise.all(
        pages.map(async (p) => {
          await p.click(".language summary");
          await p.click("button[lang=" + lang + "]");
          await p.waitForSelector("html[lang=" + lang + "]");
        }),
      );
      for (const width of [
        320, 375, 390, 430, 640, 651, 768, 820, 930, 931, 1024, 1440,
      ]) {
        const [a, b] = await Promise.all(
          pages.map(async (p) => {
            await p.setViewportSize({ width, height: 940 });
            return p.evaluate(async () => {
              await document.fonts.ready;
              return [
                document.body.scrollWidth > innerWidth,
                ...Array.from(
                  document.querySelectorAll(
                    ".markets > button,header .logo .wordmark",
                  ),
                ).flatMap((el) => {
                  const { x, y, width, height } = el.getBoundingClientRect();
                  return [x, y, width, height];
                }),
              ];
            });
          }),
        );
        if (a[0] || b[0] || a.length!==5 || b.length!==13 || a[1]<0 || b[1]<0 || b[5]+b[7]>width+1 || b[1]>=b[5])
          errors.push([lang, width, a, b]);
      }
    }
    console.log(errors.length, JSON.stringify(errors.slice(0, 3)));
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
