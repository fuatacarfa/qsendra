// Apply the stored palette before React paints either mode.
export const themeInit = `try{document.documentElement.dataset.theme=localStorage.getItem("qs-theme")==="true"?"dark":"light"}catch{}`;

// A slow first download can leave server-rendered buttons visible before React starts.
export const walletEntryInit = `if(["/","/activity","/portfolio","/contacts","/swap","/liquidity","/invoices"].includes(location.pathname.replace(/^\\/(?:en|tr|es|pt|zh|id|ru)(?=\\/|$)/,"")||"/")){
  try{
    if(sessionStorage.getItem("qs-active")||localStorage.getItem("qsendra-testnet-v1")){
      document.documentElement.dataset.restoring="true";
      setTimeout(()=>delete document.documentElement.dataset.restoring,10000)
    }
  }catch{}
  const capture=e=>{
    const button=e.target.closest?.("button[data-wallet-entry]");
    if(!button || !e.isTrusted)return;
    e.stopImmediatePropagation();
    document.documentElement.dataset.walletEntry=button.dataset.walletEntry;
  };
  document.addEventListener("click",capture,true);
  window.addEventListener("qs-wallet-ready",()=>document.removeEventListener("click",capture,true),{once:true});
}`;
