const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const base = process.env.APP_URL,
      account = "0x" + "1".repeat(40);
    assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
    const p = await browser.newPage({
      locale: "tr",
      viewport: { width: 390, height: 830 },
    });
    p.setDefaultTimeout(8000);
    await p.route("https://**/*", (r) => r.fulfill({ json: { items: [] } }));
    await p.addInitScript((account) => {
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
      const key = "qs-tx-" + account;
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify(
            Array.from({ length: 25 }, (_, i) => ({
              hash: "0x" + (100 + i).toString(16).padStart(64, "0"),
              from: account,
              to: "0x" + "2".repeat(40),
              amount: "1",
              time: Date.now() - 86400000 - i,
              status: "Confirmed",
              fee: "",
            })),
          ),
        );
    }, account);
    const shot = async (name, selector) => {
      if (process.env.SNAP)
        await require("sharp")(await p.locator(selector).screenshot())
          .webp({ quality: 92 })
          .toFile("docs/" + name + ".webp");
    };
    await p.goto(base);
    await p.click(".noticeBell");
    await p.waitForSelector(".noticeFeed p");
    await p.keyboard.press("Escape");
    await p.evaluate((account) => {
      const k = "qs-tx-" + account,
        tx = JSON.parse(localStorage.getItem(k));
      for (let i = 0; i < 3; i++) {
        tx[i].time = Date.now() - i;
        tx[i].amount = String(i + 1);
      }
      tx[0].status = "Pending";
      localStorage.setItem(k, JSON.stringify(tx));
    }, account);
    await p.reload();
    await p.click(".noticeBell");
    await p.waitForSelector(".noticeRow");
    const rows = p.locator(".noticeRow");
    assert.equal(await rows.count(), 3);
    await shot("notices", ".notices");
    const box = await p.locator(".notices").boundingBox();
    await p.click(".readAll");
    await p.waitForSelector(".noticeFeed p");
    await p.keyboard.press("Escape");
    await p.click(".queueToggle");
    const panel = p.locator(".queuePanel");
    await panel.waitFor();
    const b = await panel.boundingBox();
    assert(Math.abs(b.width - box.width) < 1);
    assert(Math.abs(b.y - box.y) < 1);
    assert(b.height <= 650);
    for (const theme of ["dark", "light"]) {
      await p.evaluate(
        (t) => (document.documentElement.dataset.theme = t),
        theme,
      );
      for (const icon of await p.locator(".queueBar svg.lucide").all()) {
        assert.equal(
          await icon.evaluate((e) => getComputedStyle(e).backgroundColor),
          "rgba(0, 0, 0, 0)",
        );
      }
      assert.equal(
        await panel
          .locator("h2 svg")
          .evaluate((e) => getComputedStyle(e).backgroundColor),
        "rgba(0, 0, 0, 0)",
      );
    }
    await shot("pending", ".queuePanel");
    await p.keyboard.press("Escape");
    await p.reload();
    await p.click(".noticeBell");
    await p.waitForSelector(".noticeFeed p");
    assert.equal(await rows.count(), 0);
    await p.evaluate((account) => {
      const k = "qs-tx-" + account,
        tx = JSON.parse(localStorage.getItem(k));
      tx.find((t) => t.status === "Pending").status = "Confirmed";
      localStorage.setItem(k, JSON.stringify(tx));
    }, account);
    await p.reload();
    await p.click(".noticeBell");
    await p.waitForSelector(".noticeRow[data-state=Confirmed]");
    assert.equal(await rows.count(), 1);
    await rows.first().click();
    await p.reload();
    await p.click(".noticeBell");
    await p.waitForSelector(".noticeFeed p");
    console.log(
      "History exclusion, read persistence, state change and matching panel geometry passed",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
