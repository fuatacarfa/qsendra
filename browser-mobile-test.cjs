const pw = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const engine = process.argv[2] || "chromium";
  const b = await pw[engine].launch(
    engine === "chromium"
      ? { executablePath: "/usr/bin/chromium", args: ["--no-sandbox"] }
      : {},
  );
  try {
    const base = process.env.APP_URL;
    const p = await b.newPage({
      viewport: { width: 375, height: 812 },
      hasTouch: true,
      ...(engine === "firefox" ? {} : { isMobile: true }),
      ignoreHTTPSErrors: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(11000);
    await p.goto(base);
    for (const [btn, dialog] of [
      [".startActions .primary", ".createChoice"],
      [".startActions button.demoCTA", ".permissions"],
      ["header .account", ".permissions"],
    ]) {
      await p.tap(btn);
      await p.waitForSelector(dialog);
      const top = await p
        .locator("dialog[open]")
        .evaluate((el) => el.getBoundingClientRect().top);
      assert(top >= 44, "wallet needs a visible tap area");
      await p.touchscreen.tap(140, 26);
      await p.waitForSelector("dialog[open]", { state: "hidden" });
    }
    for (const width of [320, 390, 540, 1024]) {
      await p.setViewportSize({ width, height: 720 });
      await p.tap(".startActions .primary");
      const checkPanel = async () => {
        const panel = p.locator(".vault[open]");
        await panel.evaluate((el) =>
          Promise.all(el.getAnimations().map((animation) => animation.finished)),
        );
        const box = await panel.boundingBox();
        assert.equal(box.y, width > 560 ? 0 : 56);
        assert.equal(box.y + box.height, 720);
      };
      await checkPanel();
      await p.tap(".createChoice");
      await checkPanel();
      const password = p.locator(".vault input[type=password]").first();
      await password.fill("temporary-test-value");
      await p.touchscreen.tap(100, 28);
      await p.waitForSelector("dialog[open]", { state: "hidden" });
      await p.tap(".startActions .primary");
      await p.tap(".createChoice");
      assert.equal(await password.inputValue(), "");
      await p.tap(".vault button[aria-label='Close']");
      await p.waitForSelector("dialog[open]", { state: "hidden" });
    }
    await p.setViewportSize({ width: 375, height: 812 });
    console.log(engine, "entry OK");
    for (const path of [
      "",
      "demo",
      "analytics",
      "about",
      "docs",
      "security",
      "privacy",
      "github",
      "roadmap",
    ]) {
      await p.goto(base + "/" + path);
      await p.waitForSelector(".language");
      for (const w of [320, 390, 768, 1280]) {
        await p.setViewportSize({ width: w, height: 850 });
        const overflow = await p.evaluate(async () => {
          await document.fonts.ready;
          return [
            ...document.querySelectorAll(
              "body,header,nav,.actions,.tabs,.money,.startActions,.walletOptions,.paRow,main p,footer",
            ),
          ]
            .filter((e) => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
            .map((e) => e.className || e.tagName);
        });
        if (overflow.length) errors.push([path, w, overflow]);
      }
      if (path === "demo") {
        await p.setViewportSize({ width: 375, height: 812 });
        for (const sel of [
          ".account",
          ".markets > button:first-child",
          ".markets > button:nth-child(2)",
        ]) {
          await p.tap(sel);
          await p.waitForSelector("dialog[open]");
          await p.keyboard.press("Escape");
          await p.waitForSelector("dialog[open]", { state: "hidden" });
        }
      }
      console.log(path, errors.length);
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
