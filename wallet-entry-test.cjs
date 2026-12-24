const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const [selector, dialog, early] of [
      [".startActions .primary", ".vault .createChoice", true],
      [".startActions button.demoCTA", ".permissions", true],
      [".startActions .primary", ".vault .createChoice", false],
      ["header .account", ".permissions", false],
    ]) {
      const p = await browser.newPage({
        viewport: { width: early ? 390 : 1360, height: 860 },
        ignoreHTTPSErrors: true,
      });
      p.setDefaultTimeout(9000);
      let release,
        blocked = early;
      const gate = new Promise((resolve) => (release = resolve));
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/*.js*", async (r) => {
        if (blocked) await gate;
        await r.continue().catch(() => {});
      });
      await p.goto(process.env.APP_URL, {
        waitUntil: early ? "commit" : "networkidle",
      });
      if (!early) blocked = true;
      await p.locator(selector).click();
      if (early) {
        assert(
          await p.evaluate(
            () => !!document.documentElement.dataset.walletEntry,
          ),
        );
        blocked = false;
        release();
      }
      await p.locator(dialog).waitFor({ timeout: early ? 9000 : 1500 });
      release();
      if (dialog === ".permissions") {
        await p.evaluate(() => {
          window.calls = [];
          window.ethereum = {
            request: ({ method }) => window.calls.push(method),
          };
          window.dispatchEvent(new Event("ethereum#initialized"));
        });
        await p.getByText("Request account access").waitFor();
        assert.deepEqual(await p.evaluate(() => window.calls), []);
      }
      assert.deepEqual(errors, []);
      console.log(
        selector,
        early ? "early click" : "lazy scripts blocked",
        "OK",
      );
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
