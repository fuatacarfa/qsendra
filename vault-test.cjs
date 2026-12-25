const assert = require("node:assert/strict"),
  { chromium } = require("playwright"),
  { spawn } = require("node:child_process"),
  { randomUUID } = require("node:crypto");
const rpc = "http://127.0.0.1:18989";
const server = spawn(
  process.env.ANVIL || "anvil",
  ["--host", "127.0.0.1", "--port", "18989", "--chain-id", "19480", "--silent"],
  { stdio: "ignore" },
);
async function call(method, params) {
  return (
    await (
      await fetch(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params }),
      })
    ).json()
  ).result;
}
(async () => {
  let b;
  try {
    b = await chromium.launch({
      executablePath: "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
    const ctx = await b.newContext({ viewport: { width: 390, height: 860 } });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    p.on("pageerror", (e) => console.log("page error", e.name));
    const secret = randomUUID().slice(0, 16),
      base = process.env.APP_URL || "http://localhost:3381";
    assert.match(base, /^http:\/\/(localhost|127\.0\.0\.1):\d+$/);
    let broadcasts = 0;
    await p.route("**/*", async (r) => {
      const req = r.request(),
        url = req.url();
      assert(!String(req.postData()).includes(secret));
      if (
        url.startsWith(base + "/") ||
        url.startsWith("data:") ||
        url.startsWith("blob:")
      )
        return r.continue();
      if (url.startsWith("https://testnet.qmsscan.io/"))
        return r.fulfill({ json: { items: [] } });
      if (url === "https://rpc.testnet.qms.finance/") {
        const { id, method, params } = req.postDataJSON();
        if (method === "eth_sendRawTransaction") broadcasts++;
        return r.fulfill({
          json: { jsonrpc: "2.0", id, result: await call(method, params) },
          headers: { "Access-Control-Allow-Origin": "*" },
        });
      }
      return r.abort();
    });
    if (process.env.TEST_PASSKEY) {
      const c = await p.context().newCDPSession(p);
      await c.send("WebAuthn.enable");
      await c.send("WebAuthn.addVirtualAuthenticator", {
        options: {
          protocol: "ctap2",
          ctap2Version: "ctap2_1",
          transport: "internal",
          hasResidentKey: true,
          hasUserVerification: true,
          isUserVerified: true,
          hasPrf: true,
        },
      });
    }
    await p.goto(base, { waitUntil: "networkidle" });
    const click = (s) => p.locator(s).first().click(),
      submit = () => click(".vault .primary"),
      pw = async (s = secret) =>
        p.locator(".vault input[type=password]").first().fill(s);
    await click(".startActions .primary");
    await click(".createChoice");
    await p.waitForSelector(".vault input[type=password]");

    assert.equal(await p.innerText("#vault-min"), "At least 12 characters");
    for (const input of await p.locator(".passwordBox input").all())
      await input.fill(secret.slice(0, 7));
    await click(".passwordBox button");
    assert.equal(await p.locator(".passwordBox input[type=text]").count(), 1);
    await click(".passwordBox button");
    assert.equal(
      await p.locator(".passwordBox input[type=password]").count(),
      2,
    );
    await submit();
    await p
      .getByText("Use matching passwords of at least 12 characters.")
      .waitFor();
    await pw();
    await p.locator(".vault input[type=password]").last().fill(secret);
    await submit();
    const [d] = await Promise.all([
      p.waitForEvent("download"),
      click(".vault .outline"),
    ]);
    const backup = JSON.parse(
      require("fs").readFileSync(await d.path(), "utf8"),
    );
    assert(!JSON.stringify(backup).includes(secret));
    assert(!JSON.stringify(backup).includes("privateKey"));
    assert.equal(JSON.parse(backup.json).Crypto.kdf, "scrypt");
    await call("anvil_setBalance", [backup.address, "0x8ac7230489e80000"]);
    console.log("encrypted backup OK");
    await pw("incorrect-password");
    await submit();
    await p.waitForSelector(".vault [role=alert]");
    await pw();
    await submit();
    await p.waitForSelector(".transfer");
    console.log("unlock OK");
    await p.setViewportSize({ width: 1280, height: 900 });
    await click(".account");
    await click('dialog[open] button.outline:has-text("Qsendra Wallet")');
    await p.waitForSelector(".vaultSession");
    assert.equal(await p.locator("dialog[open]").count(), 2);
    await p.mouse.click(30, 290);
    await p.waitForSelector(".vault", { state: "hidden" });
    assert.equal(await p.locator("dialog[open]").count(), 1);
    await p.mouse.click(30, 290);
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    assert.equal(broadcasts, 0);
    await p.setViewportSize({ width: 390, height: 860 });
    console.log("Nested wallet dismissal OK");
    const dest = "0x" + "2".repeat(40);
    await p.fill("#recipient", dest);
    await p.fill("#amount", "0.01");
    await click(".transfer .primary");
    await p.check(".review .consent input");
    await click(".review .primary");
    await p.waitForSelector(".vaultSummary");
    assert.equal(broadcasts, 0);
    await click(".vault button[aria-label]");
    await p.waitForSelector(".vault", { state: "hidden" });
    assert.equal(broadcasts, 0);
    await click(".review .primary");
    await p.waitForSelector(".vaultSummary");
    assert.equal(await p.locator(".vault .passwordBox").count(), 0);
    await submit();
    await p.waitForSelector(".vault", { state: "hidden" });
    assert.equal(broadcasts, 1);
    assert.equal(
      BigInt(await call("eth_getBalance", [dest, "latest"])),
      10000000000000000n,
    );
    console.log("cancel and local EVM transfer OK");
    // Signed transfers now leave the review dialog and settle in Activity.
    await p.waitForSelector("dialog[open]", { state: "hidden" });
    await p.waitForSelector("button.row .Confirmed");
    await p.waitForSelector('.queueToggle b[data-count="0"]');
    const reviewAgain = async () => {
      await p.fill("#recipient", dest);
      await p.fill("#amount", broadcasts === 1 ? "0.02" : "0.03");
      await click(".transfer .primary");
      await p.check(".review .consent input");
      await click(".review .primary");
      await p.waitForSelector(".vaultSummary");
    };
    await reviewAgain();
    assert.equal(broadcasts, 1);
    assert.equal(await p.locator(".vault .passwordBox").count(), 0);
    await click(".vaultSession button");
    async function locked() {
      await p.waitForSelector(".startActions");
      assert.equal(
        await p
          .locator(
            ".transfer,.account[aria-label],.card .money,.vault[open],header nav",
          )
          .count(),
        0,
      );
      assert(
        !(await p.evaluate(() => sessionStorage.getItem("qs-vault-view"))),
      );
      assert(!(await p.locator("body").innerText()).includes(backup.address));
    }
    async function unlockAgain(password = secret) {
      await click(".startActions .primary");
      await click(".unlockChoice");
      await pw(password);
      await submit();
      await p.waitForSelector(".transfer");
    }
    await locked();
    await click(".startActions .primary");
    assert(
      !(await p.locator(".vaultFace").innerText()).includes(backup.address),
    );
    await click('.vault button[aria-label="Close"]');
    await locked();
    assert.equal(broadcasts, 1);
    await unlockAgain();
    await reviewAgain();
    await submit();
    await p.waitForSelector(".vault", { state: "hidden" });
    assert.equal(broadcasts, 2);
    console.log("independent approvals, manual lock and re-authentication OK");
    await p.evaluate(() => localStorage.removeItem("qsendra-testnet-v1"));
    await p.reload({ waitUntil: "networkidle" });
    await click(".startActions .primary");
    await p.waitForSelector(".restoreChoice");
    await p.setInputFiles(".vault input[type=file]", await d.path());
    await p.waitForSelector('.vault h2:text("Restore backup")');
    await p.mouse.click(120, 25);
    await p.waitForSelector(".vault", { state: "hidden" });
    await click(".startActions .primary");
    await p.waitForSelector(".restoreChoice");
    await p.setInputFiles(".vault input[type=file]", await d.path());
    await p.waitForSelector('.vault h2:text("Restore backup")');
    await pw();
    await submit();
    await p.waitForSelector(".transfer");
    assert.equal(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("qsendra-testnet-v1")).address,
      ),
      backup.address,
    );
    console.log("restore OK");
    await p.waitForTimeout(2100);
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForSelector(".transfer");
    const other = await p.context().newPage();
    await other.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(base + "/")
        ? r.continue()
        : r.abort(),
    );
    await other.goto(base);
    await other.waitForSelector(".transfer");
    await reviewAgain();
    assert.equal(await p.locator(".vault .passwordBox").count(), 0);
    assert.equal(broadcasts, 2);
    await other.click(".account");
    await other.click('dialog[open] button.outline:has-text("Qsendra Wallet")');
    assert(!/15:00|14:59/.test(await other.innerText(".vaultSession")));
    await other.click(".vaultSession button");
    await other.waitForSelector(".startActions");
    await locked();
    await other.close();
    await unlockAgain();
    console.log("Reload, second tab and global lock OK");
    await p.clock.install();
    await reviewAgain();
    await p.clock.fastForward(800000);
    await p.keyboard.press("Tab");
    await p.clock.fastForward(101000);
    await locked();
    assert.equal(broadcasts, 2);
    await unlockAgain();
    await p.evaluate(
      (addr) =>
        sessionStorage.setItem(
          "qs-vault-view",
          JSON.stringify({ addr, until: Date.now() + 900000 }),
        ),
      backup.address,
    );
    await p.reload({ waitUntil: "networkidle" });
    await p.waitForSelector(".transfer");
    await click(".account");
    await p.waitForSelector(".fundWallet");
    if(process.env.SHOTS)await p.locator("dialog[open]:has(.walletPanel)").screenshot({path:"/tmp/wallet198.png"});
    assert.equal(
      await p.getAttribute(".fundWallet a:last-child", "href"),
      "https://faucet.testnet.qms.finance/",
    );
    await p.clock.fastForward(901000);
    await locked();
    await unlockAgain();
    console.log("Lock, dismissal, legacy reload and 15 minute deadline OK");
    const replacement = randomUUID();
    const stored = () =>
      p.evaluate(() => localStorage.getItem("qsendra-testnet-v1"));
    const original = await stored();
    await click(".account");
    await click("dialog[open] button.outline");
    await click(".changePassword");
    const fields = p.locator(".vault .passwordBox input");
    for (const previous of ["wrong-old", secret]) {
      await fields.nth(0).fill(previous);
      await fields.nth(1).fill(replacement);
      await fields.nth(2).fill(replacement);
      await submit();
      if (previous !== secret) {
        await p.waitForSelector(".vault [role=alert]");
        assert.equal(await stored(), original);
      }
    }
    await p.waitForSelector(".vault h2[role=status]", { timeout: 60000 });
    const [fresh] = await Promise.all([
      p.waitForEvent("download"),
      click(".vault .outline"),
    ]);
    const next = JSON.parse(
      require("fs").readFileSync(await fresh.path(), "utf8"),
    );
    assert.equal(next.address, backup.address);
    assert.equal(next.json, JSON.parse(await stored()).json);
    assert.notEqual(next.json, backup.json);
    assert(!(await stored()).includes(replacement));
    const { Wallet } = require("ethers");
    await assert.rejects(Wallet.fromEncryptedJson(next.json, secret));
    assert.equal(
      (await Wallet.fromEncryptedJson(next.json, replacement)).address,
      backup.address,
    );
    await click('.vault button[aria-label="Close"]');
    await locked();
    console.log("password change, new backup and lock OK");
    await p.reload({ waitUntil: "networkidle" });
    await locked();
    await unlockAgain(replacement);
    if (process.env.TEST_PASSKEY) {
      await click(".account");
      await p
        .getByText("Qsendra Wallet", { exact: true })
        .filter({ visible: true })
        .first()
        .click();
      await click(".vault .primary");
      await pw("wrong-passkey-password");
      await submit();
      await p.getByText("Incorrect password.", { exact: true }).waitFor();
      assert(!JSON.parse(await stored()).device);
      await pw(replacement);
      await submit();
      await p.waitForFunction(
        () => !!JSON.parse(localStorage.getItem("qsendra-testnet-v1")).device,
      );
      await p.reload({ waitUntil: "networkidle" });
      await p.waitForSelector(".transfer");
      await click(".account");
      await click(".endSession");
      await locked();
      await click(".startActions .primary");
      await click(".unlockChoice");
      await click(".vault .outline");
      await p.waitForSelector(".transfer");
      console.log("passkey OK");
    }
    await click(".account");
    await click(".endSession");
    await click(".startActions .primary");
    await p.waitForSelector(".restoreChoice");
    await p.setInputFiles(".vault input[type=file]", await d.path());
    await p.waitForSelector('.vault h2:text("Restore backup")');
    await pw();
    await submit();
    await click(".decision .primary");
    await p.waitForSelector(".transfer");
    assert.equal(JSON.parse(await stored()).json, backup.json);
    await click(".account");
    await click('dialog[open] button.outline:has-text("Qsendra Wallet")');
    await click(".removeWallet");
    await pw();
    await p.check(".vault .consent input");
    await submit();
    await click(".decision .outline");
    await p.waitForSelector(".vault .primary:enabled");
    assert(await stored());
    await pw();
    await submit();
    await click(".decision .primary");
    await p.waitForSelector(".startActions");
    assert.equal(await stored(), null);
    console.log("Backup replacement and explicit removal OK");
  } finally {
    await b?.close();
    server.kill();
  }
})();
