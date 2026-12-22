const fs = require("fs");
const { buildSync } = require("esbuild");
const css = fs.readFileSync("app/style.css", "utf8");
const font = fs
  .readFileSync(
    "node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2",
  )
  .toString("base64");
const js = buildSync({
  stdin: {
    contents: `
import {createRoot} from 'react-dom/client'
import App from './app/page'
import {parseEther} from 'ethers'
const account='0x71f2'+'a'.repeat(32)+'8a42'
const data=[-12.5,80,-4,25,-30,100,-7.5,9,-2,12].map((n,i)=>{
 const addr='0x'+['3a7e','8c4d','b91c','f2a9','c6e1','d4b8','9e72','ab15','2345','2911'][i]+'0'.repeat(32)+['91b0','2f19','4d2e','7c3d','9a7b','e1f0','3c6f','4321','0912','3012'][i]
 return {from:{hash:n<0?account:addr},to:{hash:n<0?addr:account},timestamp:new Date(Date.now()-i*75490000-3600000).toISOString(),value:String(parseEther(String(Math.abs(n)))),hash:'0x'+(i+1).toString(16).repeat(64),fee:{value:'21000000000000'},status:i===3?null:i===8?'error':'ok'}
})
globalThis.demoFetch=async()=>({ok:true,json:async()=>({items:data})})
let balance=parseEther('1248.50');const txs={}
globalThis.demoWallet={request:async({method,params})=>{
 if(method==='eth_sendTransaction'){const hash='0x'+Date.now().toString(16).padStart(64,'0');balance-=BigInt(params[0].value)+21000000000000n;txs[hash]={...params[0],hash};return hash}
 if(method==='eth_getTransactionByHash')return txs[params[0]]
 if(method==='eth_getTransactionReceipt')return {transactionHash:params[0],status:'0x1',blockNumber:'0x99',gasUsed:'0x5208',effectiveGasPrice:'0x3b9aca00'}
 return {eth_requestAccounts:[account],eth_chainId:'0x4c18',eth_accounts:[account],eth_getBalance:'0x'+balance.toString(16),eth_estimateGas:'0x5208',eth_gasPrice:'0x3b9aca00',eth_getBlockByNumber:{timestamp:Date.now()/1000}}[method]
}}
const mem={}
globalThis.demoStore={getItem:k=>mem[k],setItem:(k,v)=>mem[k]=v}
createRoot(document.getElementById('root')).render(<App/>)
`,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  jsx: "automatic",
  minify: true,
  define: {
    "process.env.QSENDRA_DEMO": '"1"',
    "process.env.NODE_ENV": '"production"',
    "window.ethereum": "globalThis.demoWallet",
    "location.origin": '"https://qsendra.invalid"',
    "location.pathname": '"/"',
    fetch: "globalThis.demoFetch",
    localStorage: "globalThis.demoStore",
  },
}).outputFiles[0].text;
if (js.includes(".ethereum")) throw Error("wallet reference");
fs.mkdirSync("public", { recursive: true });
fs.writeFileSync(
  "public/demo.html",
  `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><link rel="icon" href="data:image/svg+xml;base64,${fs.readFileSync("app/icon.svg").toString("base64")}"><script>try{document.documentElement.dataset.theme=localStorage.getItem("qs-theme")==="true"?"dark":"light"}catch{}</script><title>Qsendra Demo</title><style>@font-face{font-family:"Manrope Variable";font-weight:200 800;src:url(data:font/woff2;base64,${font})}${css}</style><body><div id="root"></div><script>${js.replaceAll("</script", "<\\/script")}</script></body></html>`,
);
