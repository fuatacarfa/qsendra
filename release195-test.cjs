const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const messages = require("./app/messages.json"),
  guides = require("./app/guides.json");
for (const [key, values] of Object.entries(messages)) {
  assert.equal(values.length, 6, key);
  for (const v of values) {
    assert(v.trim(), key);
    assert.deepEqual(
      v.match(/\{\w+\}/g)?.sort(),
      key.match(/\{\w+\}/g)?.sort(),
      key,
    );
  }
}
for (const lines of Object.values(guides))
  for (const row of lines)
    assert(row.length === 6 && row.every((x) => x.trim()));
console.log(
  Object.keys(messages).length,
  "message keys, six translations per key plus English",
);
(async () => {
  const url = process.env.APP_URL || "http://127.0.0.1:3197";
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      locale: "tr",
      viewport: { width: 320, height: 850 },
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(15000);
    for (const section of ["about", "security"]) {
      await p.goto(url + "/" + section);
      const group = p.locator(".reportLinks");
      await group.waitFor();
      assert.equal(
        await group.locator('a[href="https://x.com/0xFAlpha"]').count(),
        1,
      );
      const target =
        section === "security" ? "security/advisories/new" : "issues";
      assert.equal(
        await group
          .locator(
            'a[href="https://github.com/fuatacarfa/qsendra/' + target + '"]',
          )
          .count(),
        1,
      );
      assert((await p.innerText("main")).includes("GitHub"));
    }
    let offline = false;
    await p.route("**/api/analytics?*", (r) => {
      if (offline) return r.fulfill({ status: 503, body: "" });
      const query = new URL(r.request().url()).searchParams;
      const days = Number(query.get("days")),
        page = Number(query.get("page") || 1);
      const now = Date.now();
      return r.fulfill({
        json: {
          start: now - (days - 1) * 86400000,
          now,
          daily: [16, ...Array(days - 1).fill(0)],
          total: 16,
          historical: 1,
          wallets: 6,
          volume: "0",
          counts: [0, 16, 0, 0, 0, 0],
          page,
          recent: Array.from({ length: page === 1 ? 15 : 1 }, (_, i) => ({
            kind: 1,
            hash: "0x" + String(i + page * 15).padStart(64, "0"),
            time: now,
            wei: "0",
          })),
        },
      });
    });
    await p.goto(url + "/analytics");
    await p.waitForSelector(".paRecent a");
    await p.locator(".txTitle button").filter({ hasText: "2" }).click();
    await p.waitForFunction(
      () => document.querySelectorAll(".paRecent a").length === 1,
    );
    await p.locator(".paRange button").first().click();
    await p.waitForFunction(
      () =>
        document.querySelectorAll(".paBars>div").length === 7 &&
        document.querySelectorAll(".paRecent a").length === 15,
    );
    offline = true;
    await p.click(".paRow button[title]");
    await p.waitForSelector(".qsPanel [role=alert]");
    assert.match(await p.innerText(".qsPanel [role=alert]"), /Son başarılı güncelleme/);
    assert.equal(await p.locator(".paRecent a").count(), 15);
    offline = false;
    await p.click(".paRow button[title]");
    await p.waitForSelector(".qsPanel [role=alert]", { state: "hidden" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(errors, []);
    console.log(
      "Contact links, analytics paging, range, stale and recovery passed",
    );
  } finally {
    await b.close();
  }
})();
