const assert = require("node:assert/strict"),
  { chromium } = require("playwright");
const base = process.env.APP_URL;
assert.match(base, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      locale: "en",
      viewport: { width: 390, height: 860 },
    });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error" && /hydration|Minified React/i.test(m.text()))
        errors.push(m.text());
    });
    const shot = async (name) => {
      if (process.env.SNAP) {
        await p.waitForTimeout(500);
        await require("sharp")(await p.screenshot())
          .webp({ quality: 92 })
          .toFile("docs/b6-" + name + ".webp");
      }
    };
    for (const code of ["tr", "es", "pt", "id", "zh", "ru", "en"]) {
      const r = await p.goto(base + "/" + code + "/docs");
      const html = await r.text();
      assert(html.includes('<html lang="' + code + '"'));
      assert.equal((html.match(/hreflang=/gi) || []).length, 8);
      await p.waitForSelector(
        'button[lang="' + code + '"][aria-pressed=true]',
        { state: "attached" },
      );
      assert.equal(await p.getAttribute("html", "lang"), code);
    }
    await p.goto(base + "/tr");
    await p.waitForSelector(".hero");
    await p.click(".language summary");
    await p.click(".language button[lang=es]");
    await p.waitForURL(base + "/es");
    await p.goto(base + "/demo#activity");
    await p.click(".language summary");
    await p.click(".language button[lang=tr]");
    await p.selectOption(".kindChoices", "Sent");
    await p.click(".historyRange summary");
    await p.selectOption(".historyRange select", "7");
    await p
      .locator(".historyRange input[type=date]")
      .first()
      .fill("2099-01-01");
    assert.equal(await p.locator("button.row").count(), 0);
    await p.click(".historyRange button");
    assert(await p.locator("button.row").count());
    await p.click(".historyRange summary");
    await p.evaluate(() => window.scrollTo(0, 0));
    await shot("filters");
    await p.click("[data-page=Portfolio]");
    await p.waitForSelector(".swapOnly");
    assert.equal(await p.locator(".swapOnly").count(), 3);
    await p.setViewportSize({ width: 1360, height: 920 });
    await p.click("[data-page=Activity]");
    await p.click(".historyRange summary");
    await shot("activity");
    await p.route("https://**/*", (r) => r.fulfill({ json: { items: [] } }));
    await p.addInitScript(() => {
      const account = "0x" + "1".repeat(40);
      sessionStorage.setItem("qs-active", account);
      window.ethereum = {
        on() {},
        request: async ({ method }) =>
          ({
            eth_accounts: [account],
            eth_chainId: "0x4c18",
            eth_getBalance: "0x100000",
          })[method] ?? null,
      };
    });
    await p.goto(base + "/tr/activity");
    await p.click("[data-page=Contacts]");
    await p.waitForURL(base + "/tr/contacts");
    await p.goBack();
    await p.waitForSelector(".activityFilters");
    await p.reload();
    await p.waitForSelector(".activityFilters");
    assert.equal(await p.getAttribute("html", "lang"), "tr");
    assert.deepEqual(errors, []);
    console.log(
      "Localized SSR, alternate links, navigation, filters and asset labels passed",
    );
  } finally {
    await b.close();
  }
})();
