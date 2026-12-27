const { chromium } = require("playwright"),
  assert = require("node:assert");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 940 } });
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => console.error(e));
    const shot = async (name) =>
      p.screenshot({
        path: "../V13-" + name + ".png",
        fullPage: !name.startsWith("Wallet"),
      });
    const click = async (s) => p.locator(s).first().click();
    const check = async () =>
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.setContent(require("fs").readFileSync("public/demo.html", "utf8"));
    await p.waitForSelector(".row");
    await click(".account");
    await p.waitForSelector(".walletAddress");
    await p.waitForTimeout(450);
    await shot("Wallet");
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("WalletMobile");
    await check();
    await p.setViewportSize({ width: 1440, height: 940 });
    await p.mouse.click(180, 220);
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await p.evaluate(() => document.fonts.ready);
    await shot("Overview");
    await click("header nav a:nth-child(2)");
    await shot("Activity");
    await click("button.row");
    await p.waitForTimeout(450);
    await shot("Details");
    await Promise.all([
      p.waitForEvent("download"),
      click("dialog[open] .primary"),
    ]);
    await click("[title=Close]");
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await p.fill(".activityFilters input[aria-label]", "3a7e");
    assert.equal(await p.locator("button.row").count(), 1);
    await Promise.all([p.waitForEvent("download"), click("button.outline")]);
    await click("header nav a:nth-child(3)");
    await click("button.outline");
    await p.locator("dialog[open] input").first().fill("Ada");
    await p
      .locator("dialog[open] input")
      .last()
      .fill("0x" + "3".repeat(40));
    await click("dialog[open] .primary");
    await click(".person .blue");
    await p.fill("#amount", "1.2");
    await click(".transfer .primary");
    await p.waitForTimeout(450);
    await shot("Review");
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await click('[title="Switch theme"]');
    await click(".transfer .primary");
    await p.waitForTimeout(450);
    await shot("ReviewDark");
    await p.mouse.click(70, 150);
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await click('[title="Switch theme"]');
    await click(".transfer .primary");
    await click(".review .consent input");
    await click("dialog[open] .primary");
    await p.getByText("Simulation complete").waitFor();
    await click("[title=Close]");
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await click('[title="Switch theme"]');
    await shot("Dark");
    await click('[title="Switch theme"]');
    await p.setViewportSize({ width: 390, height: 844 });
    await check();
    await shot("Phone");
    await click(".grid .tabs button:nth-child(2)");
    await check();
    await p.waitForSelector(".qr");
    await click("header nav a:nth-child(2)");
    await check();
    await shot("PhoneActivity");
    console.log("demo checks passed");
    await p.goto(process.env.APP_URL || "http://127.0.0.1:3120", {
      waitUntil: "networkidle",
    });
    await click(".account");
    await p.locator("dialog[open]").waitFor();
    await click("[title=Close]");
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await p.addInitScript(() => {
      window.calls = [];
      let chain = "0x1";
      const account = "0xC19305A2B4D95015269eA21f56C3C79ACb981827";
      window.ethereum = {
        request: async ({ method }) => {
          window.calls.push(method);
          if (method === "wallet_switchEthereumChain") throw { code: 4902 };
          if (method === "wallet_addEthereumChain") {
            chain = "0x4c18";
            return;
          }
          return {
            eth_requestAccounts: [account],
            eth_accounts: [account],
            eth_chainId: chain,
            eth_getBalance: "0xde0b6b3a7640000",
            eth_estimateGas: "0x5208",
            eth_gasPrice: "0x1",
          }[method];
        },
      };
    });
    const violations = [];
    p.on("console", (m) => {
      if (m.text().includes("Content Security Policy"))
        violations.push(m.text());
    });
    const response = await p.reload({ waitUntil: "networkidle" });
    const headers = response.headers();
    assert(
      headers["content-security-policy"].includes("frame-ancestors 'none'"),
    );
    assert.equal(headers["x-frame-options"], "DENY");
    const calls = () => p.evaluate(() => window.calls);
    await click(".account");
    await p.waitForSelector("dialog[open]");
    await p.waitForTimeout(450);
    await shot("Permissions");
    assert.deepEqual(await calls(), []);
    await click("dialog[open] .primary");
    await p.getByText("Switch to QMS Testnet", { exact: true }).waitFor();
    assert.deepEqual(await calls(), ["eth_requestAccounts", "eth_chainId"]);
    await click("dialog[open] .primary");
    await p.getByText("Add QMS Testnet", { exact: true }).waitFor();
    assert(!(await calls()).includes("wallet_addEthereumChain"));
    await click("dialog[open] .primary");
    await p.waitForSelector(".grid .card");
    await p.waitForTimeout(3500);
    console.log(await p.locator(".meta").innerText());
    if (process.env.QMS_FIXTURE) {
      await p.route("https://testnet.qmsscan.io/**", (r) =>
        r.fulfill({
          body: require("fs").readFileSync(process.env.QMS_FIXTURE),
          contentType: "application/json",
          headers: { "Access-Control-Allow-Origin": "*" },
        }),
      );
      await p.getByText("Refresh", { exact: true }).click();
      await p.waitForSelector("button.row");
      assert.equal(await p.locator("button.row").count(), 3);
      console.log("explorer response parsed");
    }
    await p.fill("#recipient", "0x" + "0".repeat(40));
    await p.fill("#amount", "0.1");
    await p.waitForSelector("#recipient[aria-invalid=true]");
    await p.waitForSelector("#receiverIssue:visible");
    assert(await p.locator(".transfer .primary").first().isDisabled());
    await p.fill("#recipient", "0x" + "2".repeat(40));
    await click(".transfer .primary");
    await p.getByText("Confirm in wallet", { exact: true }).last().waitFor();
    assert(!(await calls()).includes("eth_sendTransaction"));
    assert.equal(violations.length, 0);
    console.log("production checks passed");
  } finally {
    await b.close();
  }
})();
