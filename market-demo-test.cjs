const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (["xhr", "fetch"].includes(r.resourceType())) errors.push(r.url());
    });
    await p.addInitScript(() =>
      Object.defineProperty(window, "ethereum", {
        get() {
          throw Error("external provider");
        },
      }),
    );
    await p.goto(process.env.APP_URL + "/demo");
    const click = (s) => p.locator(s).first().click();
    const submit = async (approval = false) => {
      if(!await p.locator(".desk .consent").isVisible()) await click(".desk .primary");
      if (approval) {
        await p.waitForSelector(".desk .lpEstimate");
        assert.match(await p.innerText(".desk"), /Approval fee only/);
        assert.match(await p.innerText(".desk"), /Min\.\s+\d[\d.]* tQMS \+ [\d.]+ USDT/);
      }
      await p.check(".desk .consent input");
      await click(".desk .primary");
      if (approval) {
        await p.waitForSelector(
          ".desk[open] [role=status]:has-text('Approval confirmed')",
        );
      } else {
        await p.waitForSelector(".desk", { state: "hidden" });
        await p.waitForSelector("text=Simulation complete");
      }
    };
    await click(".markets > button");
    await p.locator(".asset input").first().fill("1");
    await p.waitForFunction(
      () => document.querySelectorAll(".asset input")[1].value,
    );
    await submit();
    await click(".markets > button");
    await p.waitForFunction(() =>
      document.querySelector(".assetFunds").innerText.includes("247"),
    );
    console.log(await p.locator(".assetFunds").allTextContents());
    await p.locator(".desk .tabs button").last().click();
    await p.locator(".asset input").first().fill("2");
    await submit(true); await p.waitForSelector(".approvalSteps:has-text('Permission granted')");
    await submit();
    await click(".markets > button");
    await p.waitForFunction(() =>
      document.querySelector(".assetFunds").innerText.includes("245"),
    );
    console.log(await p.locator(".assetFunds").allTextContents());
    await p.keyboard.press("Escape");
    await p.waitForSelector(".row .marketAmounts");
    assert.equal(await p.locator(".row .marketAmounts").count(), 2);
    await p.locator("header nav button").nth(1).click();
    await p.waitForFunction(
      () =>
        document.querySelectorAll(".row:has(.marketAmounts) .Confirmed")
          .length === 2,
    );
    for (const kind of ["Swap", "Liquidity"]) {
      await p.locator(".filters .tabs button", { hasText: kind }).click();
      assert.equal(await p.locator("button.row").count(), 1);
      await click("button.row");
      await p.waitForSelector(".marketSummary");
      assert.match(await p.innerText(".marketSummary"), /tQMS.*USDT/);
      await p.keyboard.press("Escape");
    }
    await click(".filters .tabs button");
    if (process.env.CAPTURE) {
      await p.setViewportSize({ width: 1440, height: 1000 });
      await p.mouse.move(1, 1);
      await p.waitForTimeout(600);
      await p.screenshot({ path: "docs/activity.png", fullPage: true });
    }
    await click("header nav button");
    await click('[data-page="Portfolio"]');
    const button = p.locator(".removeLP");
    await p.click(".lpHistory summary");
    await p.waitForSelector(".lpRecords");
    assert.match(await p.innerText(".lpHistory"), /Unrealized P.L/);
    await p.click(".lpHistory summary");
    async function checkLabel() {
      const [text, foreground, background] = await button.evaluate((e) => [
        e.innerText,
        getComputedStyle(e).color,
        getComputedStyle(e).backgroundColor,
      ]);
      assert(text.trim());
      assert.notEqual(foreground, background);
    }
    await button.hover();
    await checkLabel();
    await click(".removeLP");
    await checkLabel();
    if (process.env.LP_CHECK) {
      for (const lang of ["tr", "ru", "zh", "es", "id", "pt", "en"]) {
        await p.click(".language summary");
        await p.click("button[lang=" + lang + "]");
        for (const width of [320, 390, 768, 1150, 1440]) {
          await p.setViewportSize({ width, height: 900 });
          assert(
            await p
              .locator(".positionList")
              .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
          );
        }
        if (lang === "tr") {
          await p.evaluate(() =>
            document
              .querySelector("header .flex button[title]:not(.account)")
              ?.click(),
          );
          await button.hover();
          await p.waitForTimeout(250);
          await checkLabel();
          await button.click();
          await checkLabel();
          await button.click();
          await checkLabel();
          await p
            .locator(".positionList article")
            .screenshot({ path: "/tmp/lp-tr.png" });
        }
      }
      if (
        await p.evaluate(
          () => document.documentElement.dataset.theme === "dark",
        )
      )
        await p.click('[title="Switch theme"]');
      await p.mouse.move(0, 0);
      await p.waitForTimeout(400);
      if (process.env.LP_DOC)
        await p.screenshot({ path: "docs/withdrawal.png", fullPage: true });
      await p.setViewportSize({ width: 390, height: 844 });
      await p
        .locator(".positionList article")
        .screenshot({ path: "/tmp/lp-mobile.png" });
    }
    if(process.env.WITHDRAW_CAPTURE) {
      await click(".assetChoices button:last-child");
      await require("sharp")(await p.locator(".positionList article:has(.lpSettings)").screenshot()).webp({quality:94}).toFile("docs/withdrawal.webp");
    }
    await p.selectOption(".lpSettings select", "100");
    await p.fill(".lpSettings input", "37");
    await click(".lpSettings .outline");
    await p.waitForSelector(".reviewing .lpEstimate");
    assert.match(await p.innerText(".reviewing"), /Slippage 1%/);
    assert.match(await p.innerText(".reviewing"), /Approval fee only/);
    assert.doesNotMatch(await p.innerText(".reviewing .lpEstimate strong"), /^0%$/);
    await click(".portfolioBack");
    await p.selectOption(".lpSettings select", "50");
    await click(".assetChoices button:last-child");
    assert.equal(await p.locator(".lpSettings input").inputValue(),"100");
    await click(".lpSettings .outline");
    await p.waitForSelector(".reviewing .lpEstimate");
    assert.equal(await p.innerText(".reviewing .lpEstimate strong"), "0%");
    const back = await p.locator(".portfolioBack").boundingBox();
    const approve = await p.locator(".assetSheet .primary").boundingBox();
    assert(back.y - approve.y - approve.height >= 15);
    if (process.env.REVIEW_CAPTURE)
      await p.screenshot({ path: "/tmp/withdrawQ.png", fullPage: true });
    await click(".portfolioBack");
    await click(".assetChoices button:last-child");
    assert.equal(await p.locator(".lpSettings input").inputValue(),"100");
    await click(".lpSettings .outline");
    await click(".assetSheet .primary");
    await p.waitForSelector(".assetSheet :text('Approval confirmed')");
    assert.match(await p.innerText(".reviewing"),/100%/);
    assert.doesNotMatch(await p.innerText(".reviewing"),/Approval fee only/);
    assert.equal(await p.innerText(".reviewing .primary"),"Confirm in wallet");
    await click(".assetSheet .primary");
    await p.waitForSelector(".reviewing", { state: "hidden" });
    await click('[data-page="Portfolio"]');
    await p.waitForSelector(".portfolioAmount strong:not(:has(small))");
    assert.equal(await p.locator(".positionList article,.removeLP").count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
