const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.APP_URL;
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const ctx = await b.newContext({
      locale: "tr",
      colorScheme: "dark",
      ignoreHTTPSErrors: true,
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    await p.goto(base + "/");
    for (const width of [390, 1415]) {
      await p.setViewportSize({ width, height: 900 });
      await p.waitForSelector(".hero");
      const gap = await p.evaluate(
        () =>
          document.querySelector(".hero").getBoundingClientRect().top -
          document.querySelector(".appHeader").getBoundingClientRect().bottom,
      );
      console.log(width, gap);
      assert(gap >= 15);
    }
    await p.goto(base + "/demo#activity");
    await p.waitForSelector("a[data-page=Activity].active");
    for (const [selector, fragment] of [
      [".appHeader a.logo", ""],
      ["Overview", ""],
      ["Contacts", "#contacts"],
      ["Portfolio", "#portfolio"],
      ["Activity", "#activity"],
    ]) {
      const [tab] = await Promise.all([
        ctx.waitForEvent("page", { timeout: 12000 }),
        p.click(
          fragment || selector === "Overview"
            ? "a[data-page=" + selector + "]"
            : selector,
          { button: "middle" },
        ),
      ]);
      await tab.waitForURL(base + "/demo" + fragment, { timeout: 12000 });
      await tab.waitForSelector("nav a.active", { timeout: 12000 });
      assert.equal(p.url(), base + "/demo#activity");
      await tab.close();
    }
    console.log("Logo and four middle-click targets passed");
  } finally {
    await b.close();
  }
})();
