const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.APP_URL || "http://127.0.0.1:3190";
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM || "/usr/bin/chromium",args:["--no-sandbox"]});
  try {
    const p = await browser.newPage({locale:"tr", viewport:{width:360,height:800}});
    p.setDefaultTimeout(12000);
    await p.goto(base+"/demo");
    await p.click(".actions button:last-child");
    await p.fill("dialog[open] .request input[inputmode=decimal]", "1,25");
    const box = p.locator("dialog[open] .billTools");
    await box.locator(":scope > summary").click();
    await box.locator("input").first().fill("Tasarım · Aralık");
    await box.locator("input[type=date]").fill("2027-01-15");
    await box.getByText("Talebi kaydet").click();
    await box.getByText("Yeni talep").click();
    await box.locator(".billRow .qsBadge").click();
    assert.equal(await box.locator(".billRow .qsBadge").getAttribute("aria-pressed"),"true");
    await box.locator(".billRow button").nth(1).click();
    assert.equal(await p.inputValue("dialog[open] input[inputmode=decimal]"),"1.25");
    assert.equal(await box.locator("input").first().inputValue(),"Tasarım · Aralık");
    const [file] = await Promise.all([p.waitForEvent("download"),box.locator("button.outline").first().click()]);
    assert.match(file.suggestedFilename(),/^QS-.*\.pdf$/);
    await file.saveAs("/tmp/qsendra-190.pdf");
    assert.equal((await require("pdf-lib").PDFDocument.load(require("fs").readFileSync("/tmp/qsendra-190.pdf"))).getPageCount(),1);
    await p.keyboard.press("Escape");
    await p.click('[data-page="Activity"]');
    await p.click(".historyRange summary");
    await p.locator(".historyRange input[type=date]").first().fill("2099-01-01");
    assert.equal(await p.locator("button.row").count(),0);
    await p.click(".historyRange button");
    assert(await p.locator("button.row").count());
    await p.check(".historyRange input[type=checkbox]");
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log("Requests, Turkish invoice PDF and history passed");
    const account="0x"+"1".repeat(40), hash="0x"+"a".repeat(64);
    await p.addInitScript(({account,hash})=>{
      sessionStorage.setItem("qs-active",account);
      sessionStorage.setItem("qs-market-pending-"+account,JSON.stringify({hash,approval:false}));
      localStorage.removeItem("qs-tx-"+account);
      window.writes=0;
      window.ethereum={request:async({method})=>{
        if(method==="eth_accounts") return [account];
        if(method==="eth_chainId") return "0x4c18";
        if(method==="eth_getBalance") return "0x1";
        if(method==="eth_sendTransaction") window.writes++;
        if(method==="eth_getTransactionReceipt") return null;
        throw Error("unsupported");
      }};
    },{account,hash});
    let found=false;
    await p.route("https://testnet.qmsscan.io/**",r=>r.fulfill({json:{items:[]}}));
    await p.route("https://rpc.testnet.qms.finance/**",r=>{
      const {method,id}=r.request().postDataJSON();
      const result=method==="eth_chainId"?"0x4c18":found && method==="eth_getTransactionReceipt"
        ? {transactionHash:hash,from:account,blockHash:"0x"+"b".repeat(64),status:"0x1"} : null;
      return r.fulfill({json:{id,result,jsonrpc:"2.0"}});
    });
    for (const resolved of [false,true]) {
      await p.goto(base);
      await p.waitForSelector(".account");
      await p.click(".queueToggle");
      await p.click(".queueButtons button");
      await p.waitForSelector(".queuePanel [role=status] p");
      if (resolved) {
        found=true;
        // Automatic receipt recovery can remove the row before another click.
        await p.waitForFunction(a=>JSON.parse(localStorage.getItem("qs-tx-"+a)).some(t=>t.status==="Confirmed"),account);
      } else {
        await p.locator(".queuePanel [role=status] button").click();
        await p.click(".decision .primary");
      }
      await p.waitForFunction(()=>document.querySelector(".queueToggle b")?.dataset.count==="0"||!document.querySelector(".queueToggle b"));
      assert.equal(await p.evaluate(()=>window.writes),0);
      assert.equal(await p.evaluate(a=>sessionStorage.getItem("qs-market-pending-"+a),account),null);
    }
    console.log("Missing swap, stop tracking, receipt recovery and no resubmission passed");
  } finally { await browser.close(); }
})();
