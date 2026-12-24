const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const base = process.env.APP_URL;
    const p = await b.newPage({ locale: "tr-TR" });
    p.setDefaultTimeout(13000);
    await p.addInitScript(() => {
      window.calls = [];
      window.addEventListener("eip6963:requestProvider", () => {
        for (const name of [
          "Backpack",
          "Phantom",
          "Backpack",
          "Rabby Wallet",
          "  backpack Wallet  ",
        ])
          window.dispatchEvent(
            new CustomEvent("eip6963:announceProvider", {
              detail: {
                info: { name },
                provider: {
                  request: async () => {
                    window.calls.push(name);
                    throw Object.assign(new Error(), { code: 4001 });
                  },
                },
              },
            }),
          );
      });
    });
    await p.goto(base);
    await p.waitForSelector("html[lang=tr]");
    await p.click(".startActions button.demoCTA");
    const picker = p.locator(".providerSelect select");
    await picker.selectOption({ label: "Backpack" });
    await p.evaluate(() =>
      window.dispatchEvent(
        new CustomEvent("eip6963:announceProvider", {
          detail: {
            info: { name: "MetaMask" },
            provider: { request: async () => window.calls.push("MetaMask") },
          },
        }),
      ),
    );
    await p.waitForSelector('.providerSelect option[value="metamask"]', {
      state: "attached",
    });
    assert.deepEqual(
      (await picker.locator("option").allTextContents()).slice(1),
      ["MetaMask", "Rabby Wallet", "Backpack", "Phantom"],
    );
    assert.equal(await picker.inputValue(), "backpack");
    await p.click(".permissions .primary");
    await p.waitForFunction(() => window.calls.length);
    assert.deepEqual(await p.evaluate(() => window.calls), ["Backpack"]);
    await p.goto(base + "/demo");
    await p.click("[data-page=Activity]");
    const [d] = await Promise.all([
      p.waitForEvent("download"),
      p.click(".outline:has(svg.lucide-download)"),
    ]);
    assert.equal(
      fs
        .readFileSync(await d.path())
        .subarray(0, 3)
        .toString("hex"),
      "efbbbf",
    );
    for (const path of ["/demo", "/unavailable-page"]) {
      const res = await p.request.get(base + path);
      assert.match(
        res.headers()["content-security-policy"],
        /default-src 'none'/,
      );
    }
    console.log("Language, provider choice, CSV, CSP passed");
  } finally {
    await b.close();
  }
})();
