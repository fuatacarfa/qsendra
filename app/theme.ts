// Apply the stored palette before React paints either mode.
export const themeInit = `try{document.documentElement.dataset.theme=localStorage.getItem("qs-theme")==="true"?"dark":"light"}catch{}`;
