const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(15000);
    const issues = [];
    p.on("pageerror", (e) => issues.push(e.message));
    const base = process.env.APP_URL;
    const widths = [320, 390, 482, 521, 768, 1024, 1440];
    async function scan(name) {
      for (const width of widths) {
        await p.setViewportSize({ width, height: 880 });
        const bad = await p.evaluate(async () => {
          await document.fonts.ready;
          const a = [];
          if (document.body.scrollWidth > innerWidth) a.push("body");
          for (const e of document.querySelectorAll(
            ".card:has(.sig),dialog[open],.asset,.walletStatus,.marketInfo,.assetFunds,.modeBar,header,.actions,.tabs,.money,.startActions,.walletOptions,main h1,main h2,main p,nav",
          )) {
            if (!e.offsetWidth) continue;
            if (!e.matches(".card") && e.scrollWidth > e.clientWidth + 2)
              a.push(
                e.className +
                  " overflow " +
                  e.scrollWidth +
                  "/" +
                  e.clientWidth +
                  " " +
                  e.scrollHeight +
                  "/" +
                  e.clientHeight,
              );
            const boxes = Array.from(e.children)
              .filter(
                (x) =>
                  x.offsetWidth &&
                  x.tagName !== "DIALOG" &&
                  (!e.matches(".card") || x.tagName !== "svg"),
              )
              .map((x) => x.getBoundingClientRect());
            if (
              e.matches(".card") &&
              boxes.some(
                (r) =>
                  r.left < e.getBoundingClientRect().left - 1 ||
                  r.top < e.getBoundingClientRect().top - 1 ||
                  r.bottom > e.getBoundingClientRect().bottom + 1 ||
                  r.right > e.getBoundingClientRect().right + 1,
              )
            )
              a.push("content clipped");
            for (let i = 0; i < boxes.length; i++)
              for (const y of boxes.slice(i + 1)) {
                const x = boxes[i];
                if (
                  Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 &&
                  Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2
                )
                  a.push(e.className + " overlap");
              }
          }
          return a;
        });
        if (bad.length) issues.push([name, width, bad]);
        if (name === "tr wallet" && width === 482)
          await p.screenshot({ path: "../Qsendra-Wallet-Fix.png" });
      }
    }
    await p.goto(base + "/demo");
    for (const lang of ["tr", "zh", "id", "pt", "ru", "es", "en"]) {
      await p.click(".language summary");
      await p.click("button[lang=" + lang + "]");
      await scan(lang + " overview");
      await p.click(".account");
      await p.waitForSelector(".walletCard");
      await p.evaluate(() => {
        let n = document.querySelector(".walletCard .money");
        n.firstChild.textContent = "8.002957435910169591";
        n.classList.add("longBalance");
      });
      await scan(lang + " wallet");
      await p.evaluate(() => {
        document.documentElement.dataset.theme = "dark";
        document.querySelector(".walletCard .money").firstChild.textContent =
          "123456789012345678901234567890.123456789012345678";
      });
      await scan(lang + " wallet dark");
      await p.evaluate(() => { document.documentElement.dataset.theme = "light"; });
      await p.keyboard.press("Escape");
      for (const i of [0, 1]) {
        await p.locator(".markets > button").nth(i).click();
        await p.waitForSelector(".desk[open] .assetFunds b");
        await scan(lang + " market" + i);
        await p.keyboard.press("Escape");
      }
      for (const i of [1, 2, 0]) {
        await p.locator("header nav a[data-page]").nth(i).click();
        if (i) await scan(lang + " nav" + i);
      }
      console.log(lang, issues.length);
    }
    console.log(JSON.stringify(issues).slice(0, 1700));
    assert.equal(issues.length, 0);
  } finally {
    await b.close();
  }
})();
