// Local EVM integration test. Never attach a real wallet or use an external RPC.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { formatEther, parseEther } = require("ethers");
const server = spawn(
  process.env.ANVIL || "anvil",
  [
    "--silent",
    "--host",
    "127.0.0.1",
    "--port",
    "18954",
    "--chain-id",
    "19480",
    "--accounts",
    "2",
  ],
  { stdio: "ignore" },
);
let rpcId = 0;
async function rpc(method, params = []) {
  const response = await fetch("http://127.0.0.1:18954", {
    method: "POST",
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
    headers: { "Content-Type": "application/json" },
  });
  const { result, error } = await response.json();
  if (error) throw Error(JSON.stringify(error));
  return result;
}
(async () => {
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
      args: ["--no-sandbox"],
    });
    assert.equal(await rpc("eth_chainId"), "0x4c18");
    const [a, b] = await rpc("eth_accounts");
    const base = "http://127.0.0.1:"+(process.env.LOCAL_PORT || "3120")+"/";
    const balance = async (addr) =>
      BigInt(await rpc("eth_getBalance", [addr, "latest"]));
    let sent = 0,
      denied = false,
      records = [];
    async function wallet(account) {
      const p = await browser.newPage({
        viewport: { width: 1366, height: 900 },
      });
      p.setDefaultTimeout(30000);
      await p.route("https://testnet.qmsscan.io/**", (r) =>
        r.fulfill({
          json: { items: records },
          headers: { "Access-Control-Allow-Origin": "*" },
        }),
      );
      await p.route("https://rpc.testnet.qms.finance/**", async route=>{
        const {method,params,id}=route.request().postDataJSON();
        assert(["eth_chainId","eth_getBlockByNumber","eth_getTransactionByHash","eth_getTransactionReceipt"].includes(method));
        await route.fulfill({json:{jsonrpc:"2.0",id,result:await rpc(method,params)}})
      });
      await p.exposeFunction("localTestRpc", async ({ method, params }) => {
        if (["eth_accounts", "eth_requestAccounts"].includes(method))
          return [account];
        if (method === "eth_sendTransaction") {
          assert.equal(params[0].from.toLowerCase(), a);
          assert.equal(params[0].to.toLowerCase(), b);
          if (denied) return { denied: true };
          sent++;
        }
        assert(
          [
            "eth_sendTransaction",
            "eth_chainId",
            "eth_estimateGas",
            "eth_getBalance",
            "eth_gasPrice",
            "eth_getTransactionReceipt",
            "eth_getTransactionByHash",
            "eth_getBlockByNumber",
          ].includes(method),
        );
        return rpc(method, params);
      });
      await p.addInitScript(() => {
        window.ethereum = {
          request: async (q) => {
            let r = await window.localTestRpc(q);
            if (r?.denied) throw { code: 4100 };
            return r;
          },
        };
      });
      await p.goto(base, { waitUntil: "domcontentloaded" });
      await p.waitForSelector(".startActions");
      await p.locator(".account").click();
      await p.locator("dialog[open] .primary").click();
      await p.waitForSelector(".card");
      return p;
    }
    const recipient = await wallet(b);
    await recipient
      .getByRole("button", { name: "Receive", exact: true })
      .first()
      .click();
    await recipient.fill(".request input", "0.01");
    const png = await recipient.locator(".qr").screenshot();
    const { data: buf, info } = await require("sharp")(png)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const link = require("jsqr")(
      new Uint8ClampedArray(buf),
      info.width,
      info.height,
    ).data;
    assert.equal(new URL(link).searchParams.get("to").toLowerCase(), b);
    const before = await balance(b);
    const sender = await wallet(a);
    await sender.fill("#recipient", link);
    assert.equal(await sender.inputValue("#amount"), "0.01");
    await sender.locator(".transfer .primary").click();
    await sender.check(".review .consent input");
    await sender.locator("dialog[open] .primary").click();
    await sender.waitForSelector("button.row .Confirmed");
    await sender.waitForSelector('.queueToggle b[data-count="0"]');
    await sender.waitForSelector(".receiptNotice");
    assert.equal(await sender.locator(".receiptNotice").evaluate(n=>getComputedStyle(n).position),"fixed")
    if(process.env.SHOTS)await sender.screenshot({path:"/tmp/notice198.png"})
    const y=await sender.locator(".card").first().evaluate(n=>n.getBoundingClientRect().top)
    await sender.waitForSelector(".receiptNotice",{state:"detached",timeout:9000});
    assert.equal(await sender.locator(".card").first().evaluate(n=>n.getBoundingClientRect().top),y)
    assert.equal(await sender.locator("main a[download]").count(),0)
    assert.equal(sent, 1);
    assert.equal((await balance(b)) - before, parseEther("0.01"));
    const block = await rpc("eth_getBlockByNumber", ["latest", true]);
    const tx = block.transactions[0],
      receipt = await rpc("eth_getTransactionReceipt", [tx.hash]);
    assert.equal(receipt.status, "0x1");
    records = [
      {
        hash: tx.hash,
        value: tx.value,
        from: { hash: tx.from },
        to: { hash: tx.to },
        timestamp: new Date(Number(block.timestamp) * 1000).toISOString(),
        status: "ok",
        fee: {
          value: (
            BigInt(receipt.effectiveGasPrice) * BigInt(receipt.gasUsed)
          ).toString(),
        },
      },
    ];
    await recipient.evaluate(() => window.dispatchEvent(new Event("focus")));
    await recipient.waitForSelector("button.row");
    assert.match(await recipient.locator("button.row").innerText(), /Received/);
    await recipient.click("button.row")
    await sender.click('[data-page="Activity"]')
    await sender.click('button.row:has(.Confirmed)')
    for(const [page,selector] of [[recipient,"dialog[open] a[download]"],[sender,"dialog[open] a[download]"]]){
      const [file]=await Promise.all([page.waitForEvent("download"),page.click(selector)])
      const pdf=require("node:child_process").execFileSync("pdftotext",[await file.path(),"-"],{encoding:"utf8"})
      assert(pdf.includes(tx.hash))
      assert(pdf.includes("0.01 tQMS"))
      const dir=require("node:fs").mkdtempSync("/tmp/qsendra-pdf-")
      require("node:child_process").execFileSync("pdftoppm",["-r","216","-x","1350","-y","1950","-W","360","-H","360","-png","-singlefile",await file.path(),dir+"/qr"])
      const {data,info}=await require("sharp")(dir+"/qr.png").ensureAlpha().raw().toBuffer({resolveWithObject:true})
      const decoded=require("jsqr")(new Uint8ClampedArray(data),info.width,info.height)
      assert.equal(decoded?.data,"https://qsendra.vercel.app/verify#"+tx.hash)
      require("node:fs").unlinkSync(dir+"/qr.png");require("node:fs").rmdirSync(dir)
    }
    console.log("Both sender and recipient downloaded the confirmed transfer PDF")
    console.log(
      "Local EVM verified transfer and receive:",
      formatEther((await balance(b)) - before),
      "QMS",
    );

    await sender.keyboard.press("Escape")
    await sender.waitForSelector("dialog[open]", { state: "hidden" });
    await sender.click('[data-page="Overview"]')
    denied = true;
    await sender.fill("#recipient", link);
    await sender.locator(".transfer .primary").click();
    await sender.check(".review .consent input");
    await sender.locator("dialog[open] .primary").click();
    await sender.getByText("Wallet permission denied").waitFor();
    assert.equal(sent, 1);
    console.log("4100 stopped, no second transfer");
  } finally {
    server.kill();
    await browser?.close();
  }
})();
