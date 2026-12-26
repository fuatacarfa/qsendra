const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.APP_URL || "http://127.0.0.1:3190";
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await browser.newPage({
      ignoreHTTPSErrors: true,
      locale: "tr",
      viewport: { width: 480, height: 1000 },
    });
    p.setDefaultTimeout(12000);
    await p.goto(base + "/demo");
    await p.click(".actions button:last-child");
    await p.fill("dialog[open] .request input[inputmode=decimal]", "1,25");
    const box = p.locator("dialog[open] .billTools");
    await box.locator(":scope > summary").click();
    await box.locator("input").first().fill("Tasarım · Aralık");
    await box.locator("input[type=date]").fill("2027-01-15");
    await box.getByText("Talebi kaydet").click();
    const snap = async (name) => {
      if (process.env.SNAP)
        await require("sharp")(await box.screenshot())
          .webp({ quality: 90 })
          .toFile("docs/beta-" + name + ".webp");
    };
    await snap("invoice");
    await box.getByText("Ödemeyi canlandır").click();
    await box.getByText("Ödendi (demo)").waitFor();
    await box.locator("select").selectOption("Pending");
    assert.equal(await box.locator(".billRow").count(), 0);
    await box.locator("select").selectOption("Paid");
    await box.locator("[type=search]").fill("xyz");
    assert.equal(await box.locator(".billRow").count(), 0);
    await box.locator("[type=search]").fill("Tasarım");
    await box.locator(".billRow").waitFor();
    await box.locator(".archiveFilters .billExport summary").click();
    for(const format of ["CSV","JSON"]){
      const [download]=await Promise.all([
        p.waitForEvent("download"),
        box.getByRole("button",{name:format,exact:true}).click()
      ]);
      const content=require("node:fs").readFileSync(await download.path(),"utf8");
      assert(content.includes("Tasarım · Aralık"));
      assert(download.suggestedFilename().includes("demo"));
      if(format==="JSON"){
        const data=JSON.parse(content);
        assert(data.simulated);
        assert.equal(data.items.length,1);
        assert.equal(data.items[0].status,"Paid (demo)");
      }
    }
    await box.locator(".archiveFilters .billExport summary").click();
    await p.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    await p.waitForTimeout(400);
    await snap("archive");
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      box.locator("button.outline").first().click(),
    ]);
    assert.match(file.suggestedFilename(), /\.pdf$/);
    console.log("Demo archive, simulation, PDF passed");
  } finally {
    await browser.close();
  }
})();
