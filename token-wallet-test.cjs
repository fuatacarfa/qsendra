const { chromium } = require("playwright"),
  assert = require("node:assert/strict"),
  { Interface, AbiCoder } = require("ethers");
(async () => {
  const base = process.env.APP_URL;
  assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const from = "0x" + "1".repeat(40),
      to = "0x" + "2".repeat(40),
      contract = "0x5D1386fC130143F92511bC2D18124D3E414ed429",
      hash = "0x" + "a".repeat(64),
      blockHash = "0x" + "b".repeat(64),
      abi = new Interface([
        "function transfer(address,uint256)",
        "event Transfer(address indexed from,address indexed to,uint256 value)",
      ]);
    const p = await browser.newPage({ viewport: { width: 390, height: 840 } });
    p.setDefaultTimeout(11000);
    const sent = [];
    await p.route("https://testnet.qmsscan.io/**", (r) =>
      r.fulfill({ json: { items: [] } }),
    );
    await p.route("https://rpc.testnet.qms.finance/**", (r) => {
      const { method, id } = r.request().postDataJSON();
      return r.fulfill({
        json: {
          id,
          jsonrpc: "2.0",
          result:
            method === "eth_chainId"
              ? "0x4c18"
              : { number: "0x99", timestamp: Math.floor(Date.now() / 1000) },
        },
      });
    });
    await p.exposeFunction("fake", ({ method, params }) => {
      const block = {
        number: "0x99",
        timestamp: Math.floor(Date.now() / 1000),
        hash: blockHash,
        transactions: [hash],
      };
      if (method === "eth_sendTransaction") {
        sent.push(params[0]);
        return hash;
      }
      if (method === "eth_call")
        return params[0].data.startsWith("0x70a08231")
          ? AbiCoder.defaultAbiCoder().encode(["uint256"], [2000000])
          : AbiCoder.defaultAbiCoder().encode(
              ["uint112", "uint112", "uint32"],
              [1, 1, 1],
            );
      const tx = {
        hash,
        blockNumber: block.number,
        blockHash,
        from,
        to: contract,
        value: "0x0",
        input: abi.encodeFunctionData("transfer", [to, 1250000]),
      };
      return {
        eth_accounts: [from],
        eth_requestAccounts: [from],
        eth_chainId: "0x4c18",
        eth_getBalance: "0x1000000000000000",
        eth_gasPrice: "0x100",
        eth_estimateGas: "0x10000",
        eth_getTransactionByHash: tx,
        eth_getBlockByNumber: block,
        eth_getTransactionReceipt: {
          ...tx,
          transactionHash: hash,
          gasUsed: "0x10000",
          effectiveGasPrice: "0x100",
          status: "0x1",
          logs: [
            {
              address: contract,
              ...abi.encodeEventLog("Transfer", [from, to, 1250000]),
            },
          ],
        },
      }[method];
    });
    await p.addInitScript(
      () => (window.ethereum = { request: window.fake, on() {} }),
    );
    await p.goto(base + "/?to=" + to + "&token=USDT&amount=1.25", {
      waitUntil: "networkidle",
    });
    await p.click(".account");
    await p.click(".permissions .primary");
    await p.waitForSelector(".markets");
    assert.equal(await p.inputValue("#amount"), "1.25");
    assert.equal(await p.inputValue(".sendAsset"), "USDT");
    await p.locator("section:has(#amount) button.primary").last().click();
    await p.waitForSelector(".review .tokenDestination");
    assert.equal(sent.length, 0);
    assert(await p.isDisabled(".reviewBottom button.primary"));
    await p.check(".review .consent input");
    await p.click(".reviewBottom button.primary");
    await p.waitForFunction(
      (k) =>
        JSON.parse(localStorage.getItem(k) || "[]").some(
          (t) => t.status === "Confirmed" && t.token === "USDT",
        ),
      "qs-tx-" + from,
      { timeout: 20000 },
    );
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, contract);
    assert.equal(
      sent[0].data,
      abi.encodeFunctionData("transfer", [to, 1250000]),
    );
    assert.equal(sent[0].value, "0x0");
    console.log(
      "Mock ERC20 link, explicit approval, transaction and confirmation passed",
    );
  } finally {
    await browser.close();
  }
})();
