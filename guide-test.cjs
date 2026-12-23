const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const issues = [];
    for (const route of [
      "about",
      "security",
      "docs",
      "privacy",
      "roadmap",
      "github",
      "",
    ]) {
      const p = await b.newPage({ viewport: { width: 320, height: 850 } });
      p.setDefaultTimeout(5000);
      p.on("pageerror", (e) => issues.push(e.message));
      await p.goto(process.env.APP_URL + "/" + route, {
        waitUntil: "networkidle",
      });
      for (const lang of ["tr", "es", "ru", "id", "zh", "pt", "en"]) {
        await p.click(".language summary");
        await p.click("button[lang=" + lang + "]");
        await p.waitForSelector("html[lang=" + lang + "]");
        if (route === "about") assert.match(await p.innerText("main"), /QMS/);
        if (route === "docs") assert.match(await p.innerText("main"), /Qwap/);
        if (!route) await p.click(".startActions .primary");
        for (const width of [320, 390, 768, 1440]) {
          await p.setViewportSize({ width, height: 850 });
          const bad = await p.evaluate(async () => {
            await document.fonts.ready;
            return Array.from(
              document.querySelectorAll(
                "body,header,main,.walletOptions,nav,.startActions,.modeBar,.hero,footer,main p,main h2",
              ),
            )
              .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
              .map((e) => [
                e.tagName,
                e.className,
                e.scrollWidth - e.clientWidth,
              ]);
          });
          if (bad.length) issues.push([route, lang, width, bad]);
        }
        if (!route) await p.keyboard.press("Escape");
      }
      console.log(route, issues.length, JSON.stringify(issues.slice(-1)));
      await p.close();
    }
    assert.deepEqual(issues, []);
  } finally {
    await b.close();
  }
})();
