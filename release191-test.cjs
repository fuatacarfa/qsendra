const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { Wallet, Transaction, toQuantity } = require("ethers");
const wallet = Wallet.createRandom(),
  account = wallet.address,
  base = process.env.APP_URL || "http://127.0.0.1:3191";
const original = {
  hash: "0x" + "a".repeat(64),
  from: account,
  to: "0x" + "2".repeat(40),
  nonce: "0x7",
  gas: "0x5208",
  gasPrice: "0x64",
  value: "0x1",
  input: "0x",
  blockNumber: null,
  type: "0x0",
  chainId: "0x4c18",
};
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    for (const mode of [
      "Cancel",
      "Speed up",
      "wrong nonce",
      "stale",
      "retry",
    ]) {
      let sent = [],
        signs = 0;
      const p = await b.newPage({
        viewport: { width: 360, height: 820 },
        locale: "en",
      });
      p.setDefaultTimeout(10000);
      await p.route("https://testnet.qmsscan.io/**", (r) =>
        r.fulfill({ json: { items: [] } }),
      );
      await p.route("https://rpc.testnet.qms.finance/**", (r) => {
        const { id, method, params } = r.request().postDataJSON();
        let result = {
          eth_chainId: "0x4c18",
          eth_getBlockByNumber: {
            number: "0x100",
            timestamp: toQuantity(
              Math.floor(Date.now() / 1000) - (mode === "stale" ? 250 : 0),
            ),
          },
          eth_gasPrice: "0x64",
          eth_getTransactionCount: "0x7",
          eth_getTransactionByHash: original,
          eth_getTransactionReceipt: null,
        }[method];
        if (method === "eth_sendRawTransaction") {
          const tx = Transaction.from(params[0]);
          sent.push(tx);
          result = tx.hash;
        }
        return r.fulfill({ json: { id, result, jsonrpc: "2.0" } });
      });
      await p.exposeFunction("signMock", async (t) => {
        signs++;
        return wallet.signTransaction({
          type: 0,
          nonce: mode === "wrong nonce" ? 8 : Number(t.nonce),
          chainId: 19480,
          gasPrice: t.gasPrice,
          gasLimit: t.gas,
          to: t.to,
          value: t.value,
          data: t.data,
        });
      });
      await p.addInitScript(
        ({ account, original, mode }) => {
          sessionStorage.setItem("qs-active", account);
          localStorage.setItem(
            "qs-tx-" + account,
            JSON.stringify([
              {
                ...original,
                data: "0x",
                time: Date.now(),
                status: mode === "retry" ? "Failed" : "Pending",
                amount: "0.000000000000000001",
                fee: "",
              },
            ]),
          );
          window.ethereum = {
            request: async ({ method, params }) => {
              if (method === "eth_chainId") return "0x4c18";
              if (method === "eth_accounts") return [account];
              if (method === "eth_getBalance") return "0x100000";
              if (method === "eth_signTransaction")
                return window.signMock(params[0]);
              return null;
            },
          };
        },
        { account, original, mode },
      );
      await p.goto(base);
      await p.click(".queueToggle");
      const panel = p.locator(".queuePanel");
      if (mode === "Cancel") {
        await panel.locator("h2").click();
        assert(await panel.isVisible());
        assert((await panel.boundingBox()).height <= Math.min(650,p.viewportSize().height*0.78)+1);
        await p.mouse.click(5, 300);
        await panel.waitFor({ state: "hidden" });
        assert(!(await p.innerText(".networkState summary")).includes("#"));
        await p.click(".networkState summary");
        await p.waitForSelector(".networkInfo b");
        await p.click(".queueToggle");
      }
      if (mode === "retry") {
        await panel.getByText("Retry", { exact: true }).click();
        await p.waitForFunction(
          () =>
            document.querySelector("#amount")?.value === "0.000000000000000001",
        );
      } else {
        await panel
          .getByText(mode === "Cancel" ? "Cancel" : "Speed up", { exact: true })
          .click();
        if (mode === "stale") await p.waitForSelector('[data-state="Stalled"]');
        else {
          await panel.locator(".primary").waitFor();
          assert.equal(signs, 0);
          await panel.locator(".primary").click();
          if (mode === "wrong nonce")
            await panel.getByText(/wallet’s activity/).waitFor();
          else {
            await p.waitForFunction(
              () =>
                document.querySelectorAll(".queuePanel article a").length === 2,
            );
            assert.equal(sent[0].nonce, 7);
            assert.equal(sent[0].gasPrice, 125n);
            assert.equal(sent[0].to, mode === "Cancel" ? account : original.to);
            assert.equal(sent[0].value, mode === "Cancel" ? 0n : 1n);
          }
        }
      }
      assert.equal(sent.length, ["Cancel", "Speed up"].includes(mode) ? 1 : 0);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      console.log(mode, "OK");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
