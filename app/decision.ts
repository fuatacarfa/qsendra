export function decide(
  message: string,
  tr: (s: string) => string,
  fields: [string, string][] = [],
  note = "",
) {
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
    d.append(p);
    if (fields.length) {
      const dl = document.createElement("dl");
      for (const [label, value] of fields) {
        const dt = document.createElement("dt"),
          dd = document.createElement("dd");
        dt.textContent = label;
        dd.textContent = value;
        dl.append(dt, dd);
      }
      d.append(dl);
    }
    if (note) {
      const hint = document.createElement("small");
      hint.textContent = note;
      d.append(hint);
    }
    d.append(cancel, ok);
    (document.querySelector(".app") || document.body).append(d);
    d.showModal();
  });
}
