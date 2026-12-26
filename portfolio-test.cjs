const assert = require("node:assert/strict");
function load(path) {
  const mod = { exports: {} };
  new Function(
    "require",
    "module",
    require("esbuild").buildSync({
      entryPoints: [path],
      bundle: true,
      platform: "node",
      write: false,
    }).outputFiles[0].text,
  )(require, mod);
  return mod.exports;
}
const { history, summarize } = load("app/portfolioMetrics.ts");
const { estimateUSD, allocation } = load("app/valuation.ts");
assert.deepEqual(
  history([[1, 5], [2, 2], [2, 3], [5, -1], [3, NaN], [32, 9], null], 31),
  [[2, 3]],
);
const tx = {
  from: "a",
  time: 10,
  status: "Confirmed",
  block: 7,
  hash: "0x" + "1".repeat(64),
  amount: "1",
  fee: "0.01",
  market: {
    kind: "Liquidity",
    first: "USDC",
    second: "USDT",
    quote: "2",
    actual: true,
  },
};
const row = (id, fields) => ({ ...tx, hash: "0x" + id.repeat(64), ...fields });
const r = summarize(
  [
    tx,
    tx,
    row("2", { status: "Failed" }),
    row("3", { status: "Pending" }),
    row("4", { from: "b" }),
    row("5", { time: 2 }),
    row("6", { approval: true }),
    row("7", { market: { ...tx.market, actual: false } }),
    row("8", { market: { ...tx.market, kind: "Swap" } }),
    row("9", { block: undefined }),
  ],
  "a",
  5,
  15,
);
assert.equal(r.gas, "0.05");
assert.equal(r.count, 5);
assert.equal(r.swaps.length, 1);
assert.equal(r.flows.length, 1);
assert.deepEqual(
  r.flows[0].lines.map((l) => l.value),
  ["1.0", "2.0"],
);
const funds = [0n, 1000000n, 0n, 0n, 0n, 0n],
  pool = {
    balance: 1n,
    total: 2n,
    ratio: [2000000n, 4000000n],
    pair: ["USDC", "USDT"],
  };
assert.equal(estimateUSD(funds, [pool]), 4);
assert.deepEqual(allocation(funds, [pool]), { USDT: 3, USDC: 1 });
funds[0] = 100n;
assert.equal(estimateUSD(funds, [pool]), null);
console.log("Portfolio history, fees, LP and swaps passed");
assert.equal(r.average, "0.01");
assert.equal(summarize([{ ...tx, fee: "" }], "a", 5, 15).missing, 1);
async function receiptChecks() {
  const { verify, setInternalProvider } = load("app/payments.ts");
  const from = "0x" + "1".repeat(40),
    to = "0x" + "2".repeat(40),
    hash = tx.hash;
  const transfer = { from, to, hash, amount: "1", time: 1, status: "Pending" };
  const receipt = {
    from,
    to,
    transactionHash: hash,
    blockNumber: "0x1",
    blockHash: hash,
    gasUsed: "0x5208",
    effectiveGasPrice: "0x1",
  };
  global.window = {};
  const responses = {
    eth_accounts: [from],
    eth_chainId: "0x4c18",
    eth_getTransactionReceipt: receipt,
    eth_getTransactionByHash: {
      from,
      to,
      hash,
      value: 10n ** 18n,
      blockNumber: "0x1",
    },
    eth_getBlockByNumber: { hash, number: "0x1", timestamp: 100 },
  };
  setInternalProvider(async (method) => {
    assert(Object.hasOwn(responses, method));
    return responses[method];
  });
  await assert.rejects(verify(transfer), /mismatch/);
  receipt.status = "0x0";
  assert.equal((await verify(transfer)).status, "Failed");
  receipt.status = "0x1";
  assert.equal((await verify(transfer)).status, "Confirmed");
  receipt.blockHash = "0x" + "4".repeat(64);
  await assert.rejects(verify(transfer), /mismatch/);
  console.log("Incomplete receipt and block mismatch checks passed");
}
receiptChecks().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
const { benchmark } = load("app/poolHistory.ts");
const baseline = [100n, 100n, 10n];
assert.equal(benchmark(baseline, [200n, 200n, 20n]).vsHold, 0);
assert.equal(benchmark(baseline, [200n, 50n, 10n]).il, -0.2);
assert(Math.abs(benchmark(baseline, [200n, 50n, 10n]).vsHold + 0.2) < 1e-10);
assert(benchmark(baseline, [101n, 101n, 10n]).vsHold > 0);
assert.throws(() => benchmark(baseline, [0n, 1n, 1n]));
const {ledger}=load("app/lpLedger.ts");
const deposits=[{hash:"a",units:10n,add:true,usd:100},{hash:"b",units:10n,add:true,usd:200}];
const sale={hash:"c",units:5n,add:false,usd:90};
const result=ledger([...deposits,sale],15n,250);
assert.equal(result.realized,15);
assert.equal(result.basis,225);
assert.equal(result.unrealized,25);
assert.throws(()=>ledger(deposits,17n,200));
assert.throws(()=>ledger([sale],5n,10));
assert.throws(()=>ledger([sale,...deposits],15n,200));
assert.throws(()=>ledger([...deposits,deposits[0]],30n,200));
console.log("Average cost, partial withdrawal and incomplete LP records passed");
const { annualize } = load("app/poolHistory.ts");
const week=7*86400;
assert.equal(annualize(baseline,[200n,200n,20n],week).apy,0);
assert.equal(annualize(baseline,[200n,50n,10n],week).apy,0);
for(const days of [7,30]){
const stats=annualize(baseline,[101n,101n,10n],days*86400);
assert(Math.abs(stats.apy-(1.01**(365/days)-1))<1e-10);
}
assert.equal(annualize(baseline,baseline,week-1),null);
assert.equal(annualize(baseline,[99n,99n,10n],week),null);
const {attribution}=load("app/lpLedger.ts");
const lot={...deposits[0],amounts:["10","10"]};
const model=attribution([lot,sale],13,200,50,1,1);
assert(Math.abs(model.il+0.2)<1e-10);
assert.equal(model.fees,0.5);
assert.equal(ledger([lot,{...sale,units:10n}],0n,0).realized,-10);
console.log("Annualization, proportional exits and closed LP passed");
async function windowCheck(){
 const {comparePool}=load("app/poolHistory.ts"),{pools}=load("app/qwap.ts");
 const now=Math.floor(Date.now()/1000),original=global.fetch;
 let ready=false;
 const word=n=>n.toString(16).padStart(64,"0");
 global.fetch=async (url,options)=>{
 let result;
 if(!options.body){
 const monthly=now-Number(new URL(url).searchParams.get("timestamp"))===30*86400;
 result={blockNumber:monthly?(ready?1:0):2};
 }else{
 const {method,params}=JSON.parse(options.body);
 if(method==="eth_chainId")result="0x4c18";
 else if(method==="eth_getBlockByNumber"){
 const n=params[0]==="latest"?3:Number(params[0]);
 result={number:"0x"+n,timestamp:now-[0,30,7,0][n]*86400};
 }else{
 assert.equal(method,"eth_call");
 result="0x"+(params[0].data==="0x18160ddd"?word(10):word(100)+word(100)+word(0));
 }
 }
 return {ok:true,status:200,json:async()=>({id:191,result})}
 };
 try{
 const read=()=>comparePool(pools["USDT-tQMS"],30);
 assert.equal((await read()).days,7);
 ready=true;
 assert.equal((await read()).days,30);
 console.log("Automatic 7 to 30 day transition passed");
 }finally{global.fetch=original}
}
windowCheck().catch(e=>{console.error(e);process.exitCode=1});
const poolSeries=load("app/api/pool-series/series.ts");
const hour=3600000,iso=i=>new Date(i*hour).toISOString();
const samples={start:iso(0),end:iso(25),interval_seconds:3600,as_of_block:{time:iso(25)},total_volume_usd:"50",points:Array.from({length:25},(_,i)=>({timestamp:iso(i+1),volume_usd:"2"}))};
const series=poolSeries.aggregate(samples,7,25*hour);
assert.deepEqual(series.points.map(p=>p.volume),[48,2]);
assert.throws(()=>poolSeries.aggregate({...samples,total_volume_usd:"51"},7,25*hour));
assert.throws(()=>poolSeries.aggregate({...samples,points:samples.points.slice(1)},7,25*hour));
assert.throws(()=>poolSeries.aggregate(samples,7,28*hour));
samples.points[1].volume_usd=null;
assert.throws(()=>poolSeries.aggregate(samples,7,25*hour));
console.log("Pool time buckets and missing data checks passed");
const {parseArchive}=load("app/invoiceArchive.ts");
const bill={id:"QS-01234567",note:"",amount:"1",date:"2026-01-01",due:""};
assert.equal(parseArchive(null).rows.length,0);
assert.deepEqual(parseArchive(JSON.stringify([bill])).rows,[bill]);
for(const bad of ["{","null","{}",JSON.stringify([bill,bill]),JSON.stringify([{...bill,linkedHash:123}]),JSON.stringify([bill,{}])])assert.throws(()=>parseArchive(bad));
console.log("Malformed and duplicate archive checks passed");
const {exportInvoices}=load("app/invoiceArchive.ts");
const sampleExport=[{...bill,note:'=2+2,"test"',extra:"omit",amount:"0.000000000000000001"}];
const exported=format=>exportInvoices(sampleExport,"0x1",false,"2026-01-01",x=>x,format);
assert(exported("csv").includes(`"'=2+2,""test"""`));
assert(!exported("json").includes("omit"));
assert.equal(JSON.parse(exported("json")).items[0].amount,sampleExport[0].amount);
