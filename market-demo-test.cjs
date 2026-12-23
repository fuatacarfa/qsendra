const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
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
    const submit = async () => {
      await click(".desk .primary");
      await p.check(".desk .consent input");
      await click(".desk .primary");
      await p.waitForFunction(
        () =>
          !document.querySelector(".desk .consent") &&
          /Simulation complete|Approval confirmed/.test(
            document.querySelector(".desk [role=status]").textContent,
          ),
      );
      console.log(await p.innerText(".desk [role=status]"));
    };
    await click(".markets > button");
    await p.locator(".asset input").first().fill("1");
    await p.waitForFunction(
      () => document.querySelectorAll(".asset input")[1].value,
    );
    await submit();
    await p.waitForFunction(() =>
      document.querySelector(".assetFunds").innerText.includes("247"),
    );
    console.log(await p.locator(".assetFunds").allTextContents());
    await p.locator(".desk .tabs button").last().click();
    await p.locator(".asset input").first().fill("2");
    await submit();
    await submit();
    await p.waitForFunction(() =>
      document.querySelector(".assetFunds").innerText.includes("245"),
    );
    console.log(await p.locator(".assetFunds").allTextContents());
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})();
