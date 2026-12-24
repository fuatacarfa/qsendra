const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const errors = [];
    for (const theme of ["dark", "light"]) {
      const p = await b.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(e.message));
      await p.addInitScript(
        (v) => localStorage.setItem("qs-theme", v),
        String(theme === "dark"),
      );
      await p.goto(process.env.APP_URL + "/demo");
      await p.waitForSelector(".card");
      for (const lang of ["tr", "zh", "ru", "pt", "id", "es", "en"]) {
        await p.click(".language summary");
        await p.click("button[lang=" + lang + "]");
        await p.waitForSelector("html[lang=" + lang + "]");
        for (const action of [0, 1]) {
          await p.locator(".markets>button").nth(action).click();
          if (action === 0 && lang === "tr") {
            await p.locator(".coinChoice").last().click();
            await p
              .locator(".coinList button")
              .filter({ hasText: "WETH" })
              .click();
          }
          await p.locator(".asset input").first().fill("0.01");
          await p.waitForFunction(
            () => document.querySelectorAll(".asset input")[1]?.value,
          );
          for (const width of [320, 390, 768, 1440]) {
            await p.setViewportSize({ width, height: 795 });
            const bad = await p.locator(".desk").evaluate(async (d, theme) => {
              await document.fonts.ready;
              const cs = getComputedStyle(d),
                issues = [];
              if (cs.borderLeftWidth !== "0px" || cs.colorScheme !== theme)
                issues.push([cs.borderLeft, cs.colorScheme]);
              for (const e of [
                d,
                ...d.querySelectorAll(
                  "input,.tabs,.asset,.assetFunds,.marketInfo,.coinChoice,button",
                ),
              ]) {
                if (e.clientWidth && e.scrollWidth > e.clientWidth + 2)
                  issues.push([
                    e.tagName,
                    e.className,
                    e.scrollWidth,
                    e.clientWidth,
                  ]);
              }
              return issues;
            }, theme);
            if (bad.length) errors.push({ lang, theme, width, action, bad });
            if (
              process.env.CAPTURE &&
              ["zh", "tr", "en"].includes(lang) &&
              [390, 768].includes(width) &&
              !action
            )
              await p.screenshot({
                path: "/tmp/palette-" + theme + lang + width + ".png",
              });
          }
          await p.keyboard.press("Escape");
        }
        console.log(theme, lang, errors.length);
      }
      await p.close();
    }
    console.log(errors.slice(0, 8));
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
