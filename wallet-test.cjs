const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(8000);
    const calls = [];
    await p.exposeFunction("record", (x) => calls.push(x));
    await p.addInitScript(
      () =>
        (window.ethereum = {
          on() {},
          removeListener() {},
          async request({ method }) {
            await window.record(method);
            throw Object.assign(Error("Denied"), { code: 4100 });
          },
        }),
    );
    await p.goto(process.env.APP_URL + "/demo.html");
    await p.locator(".walletEntry").click();
    await p.getByText("Request account access").waitFor();
    assert.deepEqual(calls, []);
    await p.getByText("Request account access").click();
    await p.getByText("Access denied", { exact: true }).first().waitFor();
    assert.deepEqual(calls, ["eth_requestAccounts"]);
    console.log("Wallet handoff and permission stop passed");
  } finally {
    await b.close();
  }
})();
