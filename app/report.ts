import { commitment, type Intent } from "./metrics";
const prefix = "qs-confirm:";
const post = (body: string, timeout = 8000) =>
  fetch("/api/analytics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal: AbortSignal.timeout(timeout),
    keepalive: true,
  });
export async function prepare(tx: Intent) {
  try {
    if (location.origin === "https://qsendra.vercel.app") {
      const r = await post(JSON.stringify({ digest: commitment(tx) }), 3000);
      if (r.ok) return (await r.json()).ticket as string;
    }
  } catch {}
}
async function retry(key: string, body: string, n = 0) {
  try {
    const r = await post(body);
    if (r.status === 200 || r.status === 400) {
      localStorage.removeItem(key);
      return;
    }
  } catch {}
  if (n < 10)
    setTimeout(() => retry(key, body, n + 1), Math.min(30000, 2000 * (n + 1)));
}
export function report(ticket: string | undefined, hash: string) {
  if (!ticket) return;
  const body = JSON.stringify({ ticket, hash }),
    key = prefix + hash;
  try {
    localStorage.setItem(key, body);
  } catch {}
  void retry(key, body);
}
export function resumeReports() {
  try {
    if (location.origin === "https://qsendra.vercel.app")
      for (const k of Object.keys(localStorage))
        if (k.startsWith(prefix)) void retry(k, localStorage.getItem(k)!);
  } catch {}
}
