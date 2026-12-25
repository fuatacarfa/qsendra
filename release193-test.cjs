const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({
      locale: "tr",
      viewport: { width: 1100, height: 950 },
    });
    p.setDefaultTimeout(15000);
    const a = "0x" + "1".repeat(40);
    await p.addInitScript((a) => {
      sessionStorage.setItem("qs-active", a);
      localStorage.setItem(
        "qs-tx-" + a,
        JSON.stringify(
          ["a", "b"].map((x, i) => ({
            hash: "0x" + x.repeat(64),
            from: a,
            to: "0x" + "2".repeat(40),
            status: "Pending",
            fee: "",
            time: Date.now() - 600000 - i * 90000,
            amount: i ? "0.02" : "0.01",
            market: { first: "tQMS", second: "USDT", kind: "Swap", quote: "1" },
          })),
        ),
      );
      window.writes = 0;
      window.ethereum = {
        request: async ({ method: m }) => {
          if (/send|sign/i.test(m)) window.writes++;
          return (
            {
              eth_chainId: "0x4c18",
              eth_accounts: [a],
              eth_getBalance: "0x123",
            }[m] ?? null
          );
        },
      };
    }, a);
    let restored = false;
    await p.route("https://testnet.qmsscan.io/**", (r) =>
      r.fulfill({ json: { items: [] } }),
    );
    await p.route("https://rpc.testnet.qms.finance/**", (r) => {
      const { id, method, params } = r.request().postDataJSON();
      let result = null;
      if (method === "eth_chainId") result = "0x4c18";
      if (method === "eth_getBlockByNumber")
        result = {
          number: restored ? "0x34170" : "0x34169",
          timestamp: Math.floor(Date.now() / 1000) - (restored ? 0 : 2340),
        };
      if (method === "eth_getTransactionByHash" && params[0].startsWith("0xaa"))
        result = { hash: params[0] };
      if (restored && method === "eth_getTransactionReceipt")
        result = {
          transactionHash: params[0],
          from: a,
          blockHash: "0x" + "c".repeat(64),
          blockNumber: "0x34170",
          status: "0x1",
          logs: [],
        };
      return r.fulfill({ json: { id, result, jsonrpc: "2.0" } });
    });
    await p.goto(process.env.APP_URL || "http://localhost:3195");
    await p.waitForSelector('[data-state="Stalled"]');
    await p.click(".queueToggle");
    await p.waitForSelector(".unseenTitle");
    assert.match(await p.innerText(".unseenTitle"), /\(1\)/);
    await p.waitForTimeout(500);
    if (process.env.CAPTURE)
      await p
        .locator(".queuePanel")
        .screenshot({ path: "docs/queue193.jpg", quality: 91 });
    await p.getByText("Bu listeden kaldır").last().click();
    await p.click(".decision .primary");
    await p.waitForSelector('.queueToggle b[data-count="1"]');
    await p.keyboard.press("Escape");
    await p.click(".markets > button");
    await p.waitForSelector(".marketPause");
    assert.match(await p.innerText(".marketPause"), /39 dakika/);
    assert(await p.locator(".desk button.primary").last().isDisabled());
    await p.waitForTimeout(400);
    if (process.env.CAPTURE)
      await p
        .locator(".desk")
        .screenshot({ path: "docs/swap193.jpg", quality: 91 });
    restored = true;
    await p.evaluate(() => window.dispatchEvent(new Event("online")));
    await p.waitForSelector('[data-state="Active"]');
    await p.waitForSelector(".marketPause", { state: "hidden" });
    await p.waitForSelector('.queueToggle b[data-count="0"]');
    await p.waitForFunction(
      (a) =>
        JSON.parse(localStorage.getItem("qs-tx-" + a)).filter(
          (t) => t.status === "Confirmed",
        ).length === 2,
      a,
    );
    assert.equal(await p.evaluate(() => window.writes), 0);
    console.log(
      "Stall, missing group, archive, recovery of both receipts and zero writes passed",
    );
  } finally {
    await b.close();
  }
})();
