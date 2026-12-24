const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 960 },
      hasTouch: true,
    });
    p.setDefaultTimeout(10000);
    await p.goto(process.env.APP_URL);
    await p.click(".startActions .primary");
    await p.waitForSelector(".vault[open]");
    await p.locator(".vaultFace").click();
    assert.equal(await p.locator(".vault[open]").count(), 1);
    await p.touchscreen.tap(50, 150);
    await p.waitForSelector(".vault", { state: "hidden" });
    await p.goto(process.env.APP_URL + "/demo");
    await p.locator(".markets>button").first().click();
    await p.locator(".coinChoice").first().click();
    await p.waitForSelector(".coinList");
    await p.mouse.click(50, 150);
    await p.waitForSelector(".coinList", { state: "hidden" });
    assert.equal(await p.locator(".desk[open]").count(), 1);
    await p.mouse.click(50, 150);
    await p.waitForSelector(".desk", { state: "hidden" });
    await p.click(".recipientContacts");
    await p.click(".contactPicker .addRecipient");
    await p.locator("dialog[open] input").first().fill("Ada");
    await p
      .locator("dialog[open] input")
      .last()
      .fill("0x" + "3".repeat(40));
    await p.click("dialog[open] .primary");
    await p.click("[data-page=Contacts]");
    const star = p
      .locator(".person")
      .filter({ hasText: "Ada" })
      .locator(".star")
      .first();
    await star.click();
    assert.equal(await star.getAttribute("aria-pressed"), "true");
    await p.mouse.move(1, 1);
    if (process.env.CAPTURE) {
      await p.click('[title="Switch theme"]');
      await p.waitForTimeout(500);
      await p.screenshot({ path: "docs/contacts.png", fullPage: true });
    }
    await p.setViewportSize({ width: 320, height: 790 });
    await star.tap();
    assert.equal(await star.getAttribute("aria-pressed"), "false");
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    console.log("Backdrop, token menu, favorite OK");
  } finally {
    await b.close();
  }
})();
