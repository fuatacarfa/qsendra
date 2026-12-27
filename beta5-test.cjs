const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
const base = process.env.APP_URL;
assert.match(base, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({
      locale: "tr",
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(9000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const active = (n) =>
      p.waitForSelector('[aria-current="page"][data-page="' + n + '"]');
    const click = (n) => p.click('[data-page="' + n + '"]');
    const snap = async (name) => {
      if (!process.env.SNAP) return;
      await p.waitForTimeout(700);
      await require("sharp")(await p.screenshot())
        .webp({ quality: 91 })
        .toFile("docs/b5-" + name + ".webp");
    };
    await p.goto(base + "/demo");
    await active("Overview");
    await snap("mobile");
    await p.setViewportSize({ width: 1440, height: 960 });
    await p.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    await snap("desktop");
    await click("Contacts");
    assert.equal(new URL(p.url()).hash, "#contacts");
    await click("Portfolio");
    await p.goBack();
    await active("Contacts");
    await p.goForward();
    await active("Portfolio");
    await p.reload();
    await active("Portfolio");
    await p.locator(".markets>button").first().click();
    await p.waitForSelector(".desk[open]");
    await p.goBack();
    await p.waitForSelector(".desk[open]", { state: "hidden" });
    await active("Portfolio");
    await p.goForward();
    await p.waitForSelector(".desk[open]");
    await p.keyboard.press("Escape");
    await p.waitForURL(base + "/demo#portfolio");
    await click("Overview");
    await p.click(".actions button:first-child");
    await p.waitForSelector(".invoicePage details[open]");
    await p.reload();
    await p.waitForSelector(".invoicePage details[open]");
    await snap("invoices");
    await p.route("https://**/*", (r) => r.fulfill({ json: { items: [] } }));
    await p.addInitScript(() => {
      const a = "0x" + "1".repeat(40);
      sessionStorage.setItem("qs-active", a);
      window.ethereum = {
        on() {},
        request: async ({ method }) =>
          ({
            eth_accounts: [a],
            eth_chainId: "0x4c18",
            eth_getBalance: "0x1000000000000000",
          })[method] ?? null,
      };
    });
    for (const n of [
      "Activity",
      "Portfolio",
      "Contacts",
      "Invoices",
      "Swap",
      "Liquidity",
    ]) {
      const res = await p.goto(base + "/" + n.toLowerCase());
      assert.equal(res.status(), 200);
      if (n === "Swap" || n === "Liquidity") {
        await p.waitForSelector(".desk[open]");
        assert.equal(
          await p.locator(".desk").getAttribute("data-liquidity"),
          n === "Liquidity" ? "true" : null,
        );
        await p.keyboard.press("Escape");
        await p.waitForURL(base + "/");
      } else if (n === "Invoices")
        await p.waitForSelector(".invoicePage details[open]");
      else await active(n);
    }
    await p.goto(base + "/tr/activity");
    await active("Activity");
    assert.deepEqual(
      await p
        .locator("header nav a")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href"))),
      ["/tr", "/tr/activity", "/tr/contacts", "/tr/portfolio"],
    );
    const [nextTab] = await Promise.all([
      p.context().waitForEvent("page", { timeout: 10000 }),
      p.click("a[data-page=Contacts]", { modifiers: ["Control"] }),
    ]);
    await nextTab.waitForURL(base + "/tr/contacts", { timeout: 10000 });
    assert.equal(p.url(), base + "/tr/activity");
    await nextTab.close();
    await p.goto(base + "/");
    await active("Overview");
    await click("Activity");
    await click("Contacts");
    await p.goBack();
    await active("Activity");
    await p.reload();
    await active("Activity");
    await p.setViewportSize({ width: 320, height: 780 });
    await click("Overview");
    await p.waitForTimeout(300);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Six direct routes, mobile, demo, back/forward and refresh passed",
    );
  } finally {
    await browser.close();
  }
})();
