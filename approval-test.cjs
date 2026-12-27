const assert = require("node:assert/strict"),
  { AbiCoder } = require("ethers"),
  enc = (t, v) => AbiCoder.defaultAbiCoder().encode([t], [v]);
(async () => {
  const b = await require("playwright").chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 390, height: 840 } });
    p.setDefaultTimeout(18000);
    p.on("pageerror", console.error);
    await p.route("https://testnet.qmsscan.io/**", (r) =>
      r.fulfill({ json: { items: [] } }),
    );
    let delayed=false, hold=false;
    await p.route("https://rpc.testnet.qms.finance/**", r=>{
      const {id,method}=r.request().postDataJSON();
      return r.fulfill({json:{id,jsonrpc:"2.0",result:method==="eth_chainId"?"0x4c18":method!=="eth_getBlockByNumber"?null:{number:"0x123",timestamp:Math.floor(Date.now()/1000)-(delayed?300:0)}}});
    });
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
        if(sent.length===1){
          assert(await p.isVisible(".desk[open] .approvalSteps"));
          assert.equal(await p.locator(".txProgress[open]").count(),0);
          assert.equal(await p.locator(".desk input").first().inputValue(),"4.0");
          assert.equal(params[0].data.slice(0,10),"0xf305d719");
        }
        sent.push(params[0].data.slice(0, 10));
        receipt = 0;
        return "0x" + String(sent.length).repeat(64);
      }
      if(method==="eth_getTransactionReceipt" && (hold || /^0x[def]/.test(params[0]))) return null;
      if (method === "eth_getTransactionReceipt")
        return { transactionHash: params[0], status:"0x1",from:"0x"+"1".repeat(40),
          to:params[0].startsWith("0x1")?"0x5D1386fC130143F92511bC2D18124D3E414ed429":"0x59Ca63b6C1e0B42377edB27d93AA9c1a211f1cb1" };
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
    await p.addInitScript((legacy)=>{
      const a="0x"+"1".repeat(40),key="qs-tx-"+a;
      if(!localStorage.getItem(key)){const old={from:a,to:"0x"+"2".repeat(40),status:"Pending",time:Date.now()-3600000,expires:Math.floor(Date.now()/1000)-1000,hash:"0x"+"f".repeat(64),amount:"0.01",archived:true,market:{first:"tQMS",second:"USDT",kind:"Swap",quote:"0.005"}};localStorage.setItem(key,JSON.stringify([old,{...old,to:legacy?"0x59Ca63b6C1e0B42377edB27d93AA9c1a211f1cb1":old.to,hash:"0x"+"e".repeat(64),expires:undefined},{...old,expires:undefined,to:"0x59Ca63b6C1e0B42377edB27d93AA9c1a211f1cb1",hash:"0x"+"d".repeat(64)}]));}
    },!!process.env.LEGACY_ONLY)
    await p.goto(process.env.APP_URL || "http://localhost:3372", {
      waitUntil: "networkidle",
    });
    await p.click(".language summary");
    await p.click("button[lang=tr]");
    assert.equal(await p.locator(".markets").count(),0)
    p.on("dialog",async d=>{await d.dismiss();throw Error("Unexpected browser dialog")})
    await p.click(".account");
    await p.click(".permissions .primary");
    await p.click(".markets>button");
    await p.waitForSelector(".assetFunds button:enabled");
    const input = p.locator(".desk input").first(),
      out = p.locator(".desk input").nth(1);
    console.log(await p.locator(".assetFunds").allTextContents());
    if(process.env.LEGACY_ONLY){
      await input.fill("0.01")
      await p.click(".desk .primary")
      await p.waitForSelector(".desk .consent")
      assert.equal(await p.locator(".swapRisk").count(),0)
      assert.equal(sent.length,0)
      if(process.env.SHOTS)await require("sharp")(await p.locator(".desk").screenshot()).webp({quality:92}).toFile("docs/review198.webp")
      console.log("Two missing legacy Qwap swaps, no duplicate prompt, no writes")
      return
    }
    await input.fill("1");
    await p.waitForTimeout(440);
    await input.fill("2,5");
    await p.waitForTimeout(1250);
    assert.equal(await out.inputValue(), "1,25");
    await p.click('.assetFunds [data-percent="100"]');
    assert.equal(await input.inputValue(), "9.99965");
    await p.locator(".desk .tabs button").last().click();
    await p.click('.assetFunds [data-percent="100"]');
    await p.waitForFunction(() => document.querySelectorAll(".desk input")[1].value === "2,00");
    assert.equal(await input.inputValue(), "4.0");
    assert.equal(await out.inputValue(), "2,00");

    for (let i = 0; i < 3; i+=2) {
      if (i === 2) {
        await p.click(".markets>button");
        await input.fill("0.01");
        delayed=true;
        await p.click(".desk .primary");
        await p.waitForSelector(".desk [role=status]:has-text('Ağ güncel değil')");
        assert.equal(sent.length,2);
        delayed=false;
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
        assert.equal(await p.locator(".swapRisk a").count(),1);
        assert(await p.isDisabled(".desk .primary"));
        if(process.env.CAPTURE_RISK)await require("sharp")(await p.locator(".desk").screenshot()).webp({quality:92}).toFile("docs/review.webp")
        await p.check(".swapRisk input");
        changed = true;
        await p.check(".desk fieldset ~ label.consent input");
        await p.click(".desk .primary");
        await p.waitForSelector(".desk [role=status]:has-text('Fiyat değişti')");
        assert.equal(sent.length, i);
        assert(await p.isDisabled(".desk .primary"))
        await p.check(".swapRisk input");
        await p.waitForSelector(".desk .consent");
      }
      hold=i===2;
      await p.check(".desk fieldset ~ label.consent input");
      await p.click(".desk .primary");
      await p.waitForSelector(".desk", { state: "hidden" });
      if(i===2){
        await p.waitForSelector('.txProgress[open][data-state="Pending"]');
        if(process.env.CAPTURE) await require("sharp")(await p.locator(".txProgress").screenshot()).webp({quality:94}).toFile("docs/confirmation.webp");
        await p.click('.txProgress .primary');
        await p.click('.txMini');
        await p.waitForSelector('.txProgress[open]');
        hold=false;
        await p.click(".txControls button:first-child");
      }
      await p.waitForSelector('.txProgress[data-state="Confirmed"]');
      assert.equal(await p.locator(".receiptNotice:visible,.toast:visible").count(),0);
      if(i===0){
        await p.waitForSelector(".txProgress .lpSuccess");
        assert.equal(await p.innerText(".txProgress .primary"),"Bitti");
        await p.click(".txProgress .primary");
      }
      await p.waitForSelector('.txProgress',{state:"hidden"});

    }
    await p.waitForFunction(
      () =>
        document.querySelectorAll(".row:has(.marketAmounts) .Confirmed")
          .length === 2,
    );
    assert.equal(await p.locator(".marketAmounts .Confirmed, button.row:has(.marketAmounts) .Confirmed").count(), 2);
    assert.equal(await p.locator("main a[download]").count(),0)
    await p.click('[data-page="Activity"]')
    await p.locator("button.row:has(.marketAmounts):has(.Confirmed)").filter({hasText:"Takas"}).first().click()
    const [f]=await Promise.all([p.waitForEvent("download"),p.click("dialog[open] a[download]")])
    await p.keyboard.press("Escape")
    const text=require("node:child_process").execFileSync("pdftotext",[await f.path(),"-"],{encoding:"utf8"})
    assert.match(text,/0.01 tQMS/)
    assert.match(text,/USDT/)
    assert.match(text,/Takas/)
    console.log("Guest gating, old 0.01 swaps, new quote, duplicate consent and swap PDF OK")
    await p.click('[data-page="Contacts"]');
    await p.addInitScript(()=>{
      window.entryFlash=false;
      const watch=()=>{
        const entry=document.querySelector(".startActions");
        if(entry && getComputedStyle(entry).visibility==="visible" && entry.getClientRects().length)window.entryFlash=true;
        if(!document.querySelector('[data-page="Contacts"].active'))requestAnimationFrame(watch);
      };
      requestAnimationFrame(watch)
    });
    await p.reload();
    await p.waitForSelector('[data-page="Contacts"].active');
    assert.equal(await p.locator('.startActions:visible').count(),0);
    assert.equal(await p.evaluate(()=>window.entryFlash),false);
    assert.deepEqual(sent, ["0x095ea7b3", "0xf305d719", "0x7ff36ab5"]);
  } finally {
    await b.close();
  }
})();
