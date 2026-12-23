const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { parseEther } = require("ethers");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      timezoneId: "Europe/Istanbul",
    });
    p.setDefaultTimeout(6500);
    await p.goto(process.env.APP_URL + "/demo");
    await p.click(".language summary");
    await p.click("button[lang=tr]");
    await p.fill("#amount", "1.23");
    await p.click(".transfer .tabs button:nth-child(3)");
    await p.click(".contactPicker .outline");
    await p.locator("dialog[open] input").first().fill("Ada");
    await p
      .locator("dialog[open] input")
      .last()
      .fill("0x" + "3".repeat(40));
    await p.click("dialog[open] .primary");
    await p.click(".contactPicker .person .blue");
    assert.equal(await p.inputValue("#amount"), "1.23");
    assert.equal(await p.inputValue("#recipient"), "0x" + "3".repeat(40));
    assert.match(await p.locator("button.row").first().innerText(), /UTC/);
    await p.click(".markets>button");
    for (const percent of [25, 50, 75, 100]) {
      await p.click('[data-percent="' + percent + '"]');
      assert.equal(
        parseEther(await p.locator(".asset input").first().inputValue()),
        (parseEther("1248.49965") * BigInt(percent)) / 100n,
      );
    }
    await p.goto(process.env.APP_URL + "/docs", { waitUntil: "networkidle" });
    assert.equal(await p.locator(".phase").count(), 6);
    assert.doesNotMatch(await p.innerText("main"), /simülasyon/i);
    console.log("Contacts, UTC, 4 percentages and guide OK");
  } finally {
    await b.close();
  }
})();
