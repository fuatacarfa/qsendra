export function decide(message: string, tr: (s: string) => string) {
  return new Promise<boolean>((resolve) => {
    const d = document.createElement("dialog"),
      p = document.createElement("p"),
      cancel = document.createElement("button"),
      ok = document.createElement("button");
    d.className = "decision";
    d.setAttribute("aria-label", message);
    p.textContent = message;
    cancel.textContent = tr("Cancel");
    ok.textContent = tr("Confirm action");
    cancel.className = "outline";
    ok.className = "primary";
    cancel.autofocus = true;
    cancel.onclick = () => d.close();
    ok.onclick = () => d.close("ok");
    d.onclose = () => {
      d.remove();
      resolve(d.returnValue === "ok");
    };
    d.append(p, cancel, ok);
    (document.querySelector(".app") || document.body).append(d);
    d.showModal();
  });
}
