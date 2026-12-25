const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { AbiCoder } = require("ethers");
const lp = "0x9e8529d158E1FcCF8fb4187C1c732E7aAF01Ae98",
  owner = "0x" + "1".repeat(40),
  router = "0x59Ca63b6C1e0B42377edB27d93AA9c1a211f1cb1",
  codec = AbiCoder.defaultAbiCoder();
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const mode of [
      "normal",
      "allowed",
      "changed",
      "reject",
      "failed",
      "balance",
      "leave",
    ]) {
      const context = await b.newContext({ viewport: { width: 390, height: 844 } });
      const p = await context.newPage();
      p.setDefaultTimeout(18000);
      await p.route("https://testnet.qmsscan.io/**", (r) =>
        r.fulfill({ json: { items: [] } }),
      );
      await p.route("**/api/**", (r) => r.fulfill({ status: 503, json: {} }));
      await p.route("https://rpc.testnet.qms.finance/**", (r) => {
        const { id, method } = r.request().postDataJSON();
        return r.fulfill({
          json: {
            id,
            result:
              method === "eth_chainId"
                ? "0x4c18"
                : { number: "0x123", timestamp: Math.floor(Date.now() / 1000) },
          },
        });
      });
      let sent = [],
        hold = mode === "leave";
      await p.exposeFunction("mockQms", ({ method, params }) => {
        if (method === "eth_accounts") return [owner];
        if (method === "eth_chainId") return "0x4c18";
        if (method === "eth_getBalance") return "0x2386f26fc10000";
        if (method === "eth_estimateGas") return "0x20000";
        if (method === "eth_gasPrice") return "0x100";
        if (method === "eth_sendTransaction") {
          sent.push(params[0]);
          return "0x" + String(sent.length).repeat(64);
        }
        if (method === "eth_getTransactionReceipt" && hold) return null;
        if (method === "eth_getTransactionReceipt")
          return {
            transactionHash: params[0],
            status: mode === "failed" ? "0x0" : "0x1",
            from: owner,
            to: sent[Number(params[0][2]) - 1].to,
            logs: [],
          };
        if (method !== "eth_call") throw Error(method);
        const { data, to } = params[0];
        const addr = (a) => codec.encode(["address"], [a]),
          num = (n) => codec.encode(["uint256"], [n]);
        switch (data.slice(0, 10)) {
          case "0xdd62ed3e":
            return num(sent.length || mode === "allowed" ? 2000000 : 0);
          case "0xc45a0155":
            return addr("0x2654735749d263ae355565a448d75c7d4184646b");
          case "0xf215bff5":
            return addr("0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34");
          case "0xe6a43905":
            return addr(lp);
          case "0x18160ddd":
            return num(100000000);
          case "0x0902f1ac":
            return codec.encode(
              ["uint112", "uint112", "uint32"],
              [
                mode === "changed" && sent.length ? 550000 : 500000,
                10n ** 18n,
                1,
              ],
            );
          case "0x70a08231":
            return num(
              to === lp
                ? mode === "balance" && sent.length
                  ? 2100000
                  : 2000000
                : 0,
            );
          default:
            throw Error(data);
        }
      });
      await p.addInitScript(
        ({ owner, mode }) => {
          sessionStorage.setItem("qs-active", owner);
          window.ethereum = {
            request: async (req) => {
              if (
                mode === "reject" &&
                req.method === "eth_sendTransaction" &&
                req.params[0].data.startsWith("0x02751cec") &&
                !window.rejected
              ) {
                window.rejected = true;
                throw Object.assign(Error(), { code: 4001 });
              }
              return window.mockQms(req);
            },
          };
        },
        { owner, mode },
      );
      await p.goto(process.env.APP_URL);
      await p.click('[data-page="Portfolio"]');
      if (mode === "normal") {
        const toggle = p.locator(".insights input[type=checkbox]");
        const keys = () => p.evaluate(() => Object.keys(localStorage).filter(k=>k.startsWith("qs-history-19480-")));
        assert.deepEqual(await keys(), []);
        await p.locator(".insNav button").first().click();
        await toggle.check();
        await p.waitForSelector(".insGraph .valueBar");
        assert.deepEqual(await keys(), ["qs-history-19480-" + owner.toLowerCase()]);
        await p.click('[data-page="Overview"]');
        await p.click('[data-page="Portfolio"]');
        await p.locator(".insNav button").first().click();
        await p.waitForSelector(".insGraph .valueBar");
        assert.equal(await p.locator(".insGraph .valueBar").count(),1);
        const other = await p.context().newPage();
        await other.goto(process.env.APP_URL+"/docs");
        await other.evaluate(k=>localStorage.removeItem(k),(await keys())[0]);
        await other.close();
        await p.waitForSelector(".insGraph",{state:"detached"});
        assert.equal(await toggle.isChecked(),false);
        await toggle.check();
        await toggle.uncheck();
        assert.deepEqual(await keys(), []);
        assert.equal(sent.length,0);
      }
      await p.click(".removeLP");
      await p.click(".assetChoices button:last-child");
      await p.click(".lpSettings .outline");
      if (process.env.SHOTS1911 && mode === "normal") {
        await p.waitForSelector(".reviewing .approvalSteps");
        await p.evaluate(() => document.fonts.ready);
        await require("sharp")(await p.locator(".reviewing").screenshot())
          .webp({ quality: 94 })
          .toFile("docs/lp-approval1911.webp");
      }
      await p.click(".reviewing .primary");
      if (mode === "leave") {
        await p.waitForSelector(".reviewing .primary:disabled");
        await p.waitForSelector(".reviewing a[href*='/tx/']");
        await p.click('[data-page="Overview"]');
        hold = false;
        await p.waitForFunction(
          () =>
            JSON.parse(
              localStorage.getItem("qs-tx-0x" + "1".repeat(40)) || "[]",
            )[0]?.status === "Confirmed",
        );
        await p.click('[data-page="Portfolio"]');
        await p.waitForSelector(".removeLP");
        assert.equal(sent.length, 1);
        assert.equal(await p.locator(".reviewing").count(), 0);
        console.log(mode, "passed");
        await context.close();
        continue;
      }
      if (mode === "balance") {
        await p.waitForSelector(
          '.assetSheet [role=status]:has-text("LP balance changed")',
        );
        assert.equal(sent.length, 1);
        console.log(mode, "passed");
        await context.close();
        continue;
      }
      if (mode === "changed" || mode === "reject") {
        await p.waitForSelector(
          '.reviewing [role=status]:has-text("' +
            (mode === "changed" ? "Quote changed" : "Withdrawal cancelled") +
            '")',
        );
        assert.equal(sent.length, 1);
        assert.match(await p.innerText(".reviewing"), /100%/);
        if (process.env.SHOTS1911 && mode === "changed") {
          await p.evaluate(
            () => (document.documentElement.dataset.theme = "dark"),
          );
          await require("sharp")(await p.locator(".reviewing").screenshot())
            .webp({ quality: 94 })
            .toFile("docs/lp-review1911.webp");
        }
        await p.click(".reviewing .primary");
      }
      if (mode === "failed") {
        await p.waitForSelector('.assetSheet [role=status]:has-text("Failed")');
        assert.equal(sent.length, 1);
      } else {
        await p.waitForSelector('.txProgress[data-state="Confirmed"]');
        assert.deepEqual(
          sent.map((t) => t.data.slice(0, 10)),
          mode === "allowed" ? ["0x02751cec"] : ["0x095ea7b3", "0x02751cec"],
        );
        assert.equal(sent.at(-1).to, router);
      }
      console.log(mode, "passed");
      await context.close();
    }
  } finally {
    await b.close();
  }
})();
