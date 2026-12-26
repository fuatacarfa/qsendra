const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { readFileSync } = require("node:fs");
const base = process.env.APP_URL;
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 840 },
      locale: "tr",
      ignoreHTTPSErrors: true,
    });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (["fetch", "xhr"].includes(r.resourceType()))
        errors.push(r.resourceType());
    });
    const open = async () => {
      await p.goto(base + "/demo");
      await p.click(".actions button:last-child");
    };
    await open();
    const panel = p.locator("dialog[open] .request"),
      box = panel.locator(".billTools"),
      input = panel.locator("input[inputmode=decimal]");
    await box.locator("summary").first().click();
    for (const symbol of ["USDT", "USDC"]) {
      await panel.locator(".requestCoins button", { hasText: symbol }).click();
      await input.fill("1,0000001");
      assert(await box.getByText("Talebi kaydet").isDisabled());
      await input.fill("1,25");
      await box.getByText("Talebi kaydet").click();
      await box.locator(".billRow", { hasText: symbol }).waitFor();
      await box.getByText("Yeni talep", { exact: false }).first().click();
    }
    await box.locator(".backupTools summary").click();
    async function shot(name, el) {
      if (process.env.SNAP)
        await require("sharp")(await el.screenshot())
          .webp({ quality: 92 })
          .toFile("docs/" + name + ".webp");
    }
    await shot("b3-backup", box.locator(".backupTools"));
    const row = box.locator(".billRow").first();
    async function part(amount) {
      await row.locator(".partDemo summary").click();
      await row.locator(".partDemo input").fill(amount);
      await row.locator(".partDemo button").click();
    }
    await part("0,5");
    await row.getByText("0.75 USDC", { exact: true }).waitFor();
    await shot("b3-partial", row);
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      box.locator(".backupTools button").first().click(),
    ]);
    const file = await dl.path();
    const data = JSON.parse(readFileSync(file));
    assert.deepEqual(
      data.items.map((x) => x.token),
      ["USDC", "USDT"],
    );
    await p.reload();
    await p.click(".actions button:last-child");
    await box.locator("summary").first().click();
    await box.locator(".backupTools summary").click();
    const picker = box.locator("input[type=file]");
    await picker.setInputFiles(file);
    await p.click(".decision .outline");
    await p.locator(".decision").waitFor({ state: "detached" });
    await box.locator(".backupTools button:last-of-type:enabled").waitFor();
    assert.equal(await box.locator(".billRow").count(), 0);
    await picker.setInputFiles(file);
    await p.click(".decision .primary");
    await box.locator(".billRow").nth(1).waitFor();
    await box.locator(".backupTools button:last-of-type:enabled").waitFor();
    await picker.setInputFiles(file);
    await box.getByText("Yeni fatura yok.").waitFor();
    await row.getByText("0.75 USDC", { exact: true }).waitFor();
    await part("0,85");
    await row.getByText("0.1 USDC", { exact: true }).waitFor();
    assert.equal(await row.locator(".partDemo").count(), 0);
    await box.locator(".billRow button").nth(1).click();
    assert.equal(
      await panel.locator(".requestCoins [aria-pressed=true]").innerText(),
      "USDC",
    );
    await p.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    await box.locator("summary").first().click();
    await shot("b3-request", panel);
    console.log("Backup, cancel, restore and duplicate handling passed");
    for (const token of ["USDT", "USDC"]) {
      await p.goto(
        base +
          "/demo?to=0x" +
          "3".repeat(40) +
          "&token=" +
          token +
          "&amount=1.25",
      );
      await p.waitForFunction(
        (s) => document.querySelector(".sendAsset")?.value === s,
        token,
      );
      await p.locator("#amount").fill("1.25");
      await p.locator("#amount").evaluate((e) => {
        let el = e;
        while (el && !el.querySelector("button.primary")) el = el.parentElement;
        el.querySelector("button.primary").click();
      });
      await p.waitForSelector(".review .tokenDestination");
      assert((await p.innerText(".review")).includes(token));
      await p.check(".review .consent input");
      await p.click(".reviewBottom .primary");
      await p.waitForSelector(".review", { state: "hidden" });
      assert((await p.innerText("dialog[open]")).includes(token));
      console.log(token, "demo payment passed");
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
