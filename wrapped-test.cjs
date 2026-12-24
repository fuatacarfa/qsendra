const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(9000);
    p.on("pageerror", console.error);
    await p.goto(process.env.APP_URL + "/demo");
    const click = (s) => p.locator(s).first().click();
    const snap = async (name) => {
      await p.waitForTimeout(500);
      await p.screenshot({ path: "/tmp/" + name + ".png", fullPage: true });
    };
    if (process.env.CAPTURE) await snap("quanta");
    await click("[data-page=Portfolio]");
    await p.waitForSelector('.assetLine b:not(:text("—"))');
    for (const [i, t] of [
      [0, "WQMS"],
      [1, "WQMS"],
      [2, "WETH"],
    ]) {
      await click(".markets > button");
      if (i === 2) await click(".reverse");
      if (i === 1) await click(".reverse");
      else {
        await p.locator(".coinChoice").nth(1).click();
        await p.locator(".coinList button").filter({ hasText: t }).click();
      }
      await p.locator(".asset input").first().fill("1");
      await p.waitForFunction(
        () => document.querySelectorAll(".asset input")[1].value,
      );
      console.log(await p.locator(".coinChoice").allTextContents());
      await click(".desk .primary");
      await p.check(".desk .consent input");
      await click(".desk .primary");
      await p.waitForSelector(".desk", { state: "hidden" });
      await p.waitForFunction((i) => {
        const rows = document.querySelectorAll(".assetLine b");
        return (
          rows.length === 6 &&
          (i === 2
            ? rows[2].textContent.startsWith("2,500.99")
            : rows[4].textContent === (i === 0 ? "2,501.00" : "2,500.00"))
        );
      }, i);
      const rows = await p.locator(".assetLine b").allTextContents();
      assert.equal(rows[4], i === 0 ? "2,501.00" : "2,500.00");
      assert.equal(rows.length, 6);
      if (i === 2 && process.env.CAPTURE) {
        await p.waitForSelector(".toast", { state: "hidden" });
        await p.setViewportSize({ width: 1440, height: 900 });
        await p.mouse.move(1, 1);
        await snap("port");
        await p.goto(process.env.APP_URL);
        await p.waitForSelector(".showcase .quantum");
        await snap("introQ");
      }
    }
  } finally {
    await b.close();
  }
})();
