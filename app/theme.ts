// Apply the stored palette before React paints either mode.
export const themeInit = `try{document.documentElement.dataset.theme=localStorage.getItem("qs-theme")==="true"?"dark":"light"}catch{}`;

// A slow first download can leave server-rendered buttons visible before React starts.
export const walletEntryInit = `if(location.pathname==="/"){
  const capture=e=>{
    const button=e.target.closest?.("button[data-wallet-entry]");
    if(!button || !e.isTrusted)return;
    e.stopImmediatePropagation();
    document.documentElement.dataset.walletEntry=button.dataset.walletEntry;
  };
  document.addEventListener("click",capture,true);
  window.addEventListener("qs-wallet-ready",()=>document.removeEventListener("click",capture,true),{once:true});
}`;
