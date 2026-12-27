export const codes = ["en", "tr", "es", "pt", "zh", "id", "ru"];
export const publicPaths = [
  "/",
  "/analytics",
  "/about",
  "/docs",
  "/security",
  "/privacy",
  "/roadmap",
  "/github",
  "/verify",
];
export function splitLocale(path: string) {
  const [, candidate, ...segments] = path.split("/");
  return codes.includes(candidate)
    ? { code: candidate, path: "/" + segments.join("/") }
    : { code: "", path };
}
export function withLocale(path: string, code: string) {
  return code ? "/" + code + (path === "/" ? "" : path) : path;
}
// Keep wallet payloads and editable inputs in canonical base-10 notation.
export function localNumbers(text: string, lang: string) {
  return String(text).replace(
    /\b(\d+)\.(\d+)\b/g,
    (_, whole, fraction) =>
      BigInt(whole).toLocaleString(lang) +
      (1.1).toLocaleString(lang)[1] +
      fraction,
  );
}

// Preserve every digit, including trailing zeros, in human-readable payment records.
export function recordAmount(value: string, lang: string) {
  return value.replace(/^(\d+)(?:\.(\d+))?$/, (_, whole, fraction) =>
    BigInt(whole).toLocaleString(lang).replace(/[\u00a0\u202f]/g," ") +
    (fraction ? (1.1).toLocaleString(lang)[1] + fraction : "")
  );
}
