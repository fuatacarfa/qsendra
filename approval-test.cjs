const assert = require("node:assert/strict"),
  { AbiCoder } = require("ethers"),
  enc = (t, v) => AbiCoder.defaultAbiCoder().encode([t], [v]);
(async () => {
  const b = await require("playwright").chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 390, height: 840 } });
    p.setDefaultTimeout(9000);
    p.on("pageerror", console.error);
    await p.route("https://testnet.qmsscan.io/**", (r) =>
      r.fulfill({ json: { items: [] } }),
    );
    let changed = false, sent = [],
      receipt = 0;
    await p.exposeFunction("ro", async ({ method, params }) => {
      if (["eth_accounts", "eth_requestAccounts"].includes(method))
        return ["0x" + "1".repeat(40)];
      if (method === "eth_chainId") return "0x4c18";
      if (method === "eth_getBalance") return "0x8ac7230489e80000";
      if (method === "eth_gasPrice") return "0x3b9aca00";
      if (method === "eth_estimateGas") return "0x30000";
      if (method === "eth_sendTransaction") {
        sent.push(params[0].data.slice(0, 10));
        receipt = 0;
        return "0x" + String(sent.length).repeat(64);
      }
      if (method === "eth_getTransactionReceipt")
        return receipt++ ? { transactionHash: params[0], status: "0x1" } : null;
      assert.equal(method, "eth_call");
      const data = params[0].data,
        d = data.slice(0, 10);
      if (d === "0xdd62ed3e") return enc("uint256", sent.length ? 2000000 : 0);
      if (d === "0xc45a0155")
        return enc("address", "0x2654735749d263ae355565a448d75c7d4184646b");
      if (d === "0xf215bff5")
        return enc("address", "0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34");
      if (d === "0xe6a43905")
        return enc("address", "0x9e8529d158E1FcCF8fb4187C1c732E7aAF01Ae98");
      if (d === "0x18160ddd") return enc("uint256", 100000000);
      if (d === "0x0902f1ac")
        return AbiCoder.defaultAbiCoder().encode(
          ["uint112", "uint112", "uint32"],
          [500000, 10n ** 18n, 1],
        );
      if (d === "0x70a08231") return enc("uint256", 2000000);
      if (d === "0xd06ca61f") {
        const n = BigInt("0x" + data.slice(10, 74));
        if (n === 10n ** 18n) await new Promise((r) => setTimeout(r, 900));
        return enc("uint256[]", [n, n / 2000000000000n - (changed ? 1n : 0n)]);
      }
      throw Error(d);
    });
    await p.addInitScript(
      () =>
        (window.ethereum = {
          request: window.ro,
          on: (k, f) => (window[k] = f),
        }),
    );
    await p.goto(process.env.APP_URL || "http://localhost:3372", {
      waitUntil: "networkidle",
    });
    await p.click(".language summary");
    await p.click("button[lang=tr]");
    await p.click(".markets>button");
    await p.click(".desk .primary");
    await p.click(".permissions .primary");
    await p.waitForSelector(".assetFunds button:enabled");
    const input = p.locator(".desk input").first(),
      out = p.locator(".desk input").nth(1);
    console.log(await p.locator(".assetFunds").allTextContents());
    await input.fill("1");
    await p.waitForTimeout(440);
    await input.fill("2,5");
    await p.waitForTimeout(1250);
    assert.equal(await out.inputValue(), "1.25");
    await p.click('.assetFunds [data-percent="100"]');
    assert.equal(await input.inputValue(), "9.99965");
    await p.locator(".desk .tabs button").last().click();
    await p.click('.assetFunds [data-percent="100"]');
    await p.waitForFunction(() => document.querySelectorAll(".desk input")[1].value === "2.0");
    assert.equal(await input.inputValue(), "4.0");
    assert.equal(await out.inputValue(), "2.0");

    for (let i = 0; i < 3; i++) {
      if (i === 2) {
        await p.click(".markets>button");
        await input.fill("1");
      }
      await p.click(".desk .primary");
      await p.waitForSelector(".desk .consent");
      await p.evaluate(() => {
        window.accountsChanged(["0x" + "1".repeat(40)]);
        window.chainChanged("0x4c18");
      });
      assert(await p.isVisible(".desk"));
      assert.equal(sent.length, i);
      if (i === 2) {
        changed = true;
        await p.check(".desk .consent input");
        await p.click(".desk .primary");
        await p.waitForSelector(".desk [role=status]:has-text('Fiyat değişti')");
        assert.equal(sent.length, i);
        changed = false;
        await p.click(".desk .primary");
        await p.waitForSelector(".desk .consent");
      }
      await p.check(".desk .consent input");
      await p.click(".desk .primary");
      if (i === 0)
        await p.waitForSelector(
          ".desk[open] [role=status]:has-text('onaylandı')",
        );
      else await p.waitForSelector(".desk", { state: "hidden" });
    }
    await p.waitForFunction(
      () =>
        document.querySelectorAll(".row:has(.marketAmounts) .Confirmed")
          .length === 2,
    );
    assert.equal(await p.locator(".marketAmounts").count(), 2);
    assert.deepEqual(sent, ["0x095ea7b3", "0xf305d719", "0x7ff36ab5"]);
  } finally {
    await b.close();
  }
})();
