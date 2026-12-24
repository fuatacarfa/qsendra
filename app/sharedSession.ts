import type { Wallet } from "ethers";
import type { Vault } from "./vaultStorage";
export type Signer = Pick<Wallet, "address" | "signTransaction">;
let worker: SharedWorker | undefined;
let activeId = "";
const pending = new Map<string, (value: any) => void>();
function send(message: object): Promise<any> {
  if (!worker) {
    worker = new SharedWorker("/qs-assets/session-v1.js", {
      name: "qs-wallet-v1",
      extendedLifetime: true,
    } as WorkerOptions);
    worker.port.onmessage = ({ data }) => {
      if (data.locked && activeId === data.locked) {
        activeId = "";
        window.dispatchEvent(new Event("qs-session-ended"));
      }
      pending.get(data.request)?.(data.value);
    };
    worker.onerror = () => {
      for (const resolve of pending.values()) resolve(null);
      worker = undefined;
    };
    window.addEventListener(
      "pagehide",
      () => {
        worker?.port.postMessage({ op: "leave" });
        worker = undefined;
      },
      { once: true },
    );
  }
  return new Promise((resolve) => {
    const request = crypto.randomUUID();
    const timeout = setTimeout(() => finish(null), 5000);
    function finish(value: any) {
      pending.delete(request);
      clearTimeout(timeout);
      resolve(value);
    }
    pending.set(request, finish);
    worker!.port.postMessage({ ...message, request });
  });
}
export function endShared() {
  if (activeId) worker?.port.postMessage({ op: "lock", id: activeId });
  activeId = "";
}
export async function shared(v: Vault, wallet?: Wallet) {
  if (typeof SharedWorker === "undefined") return null;
  const tag = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v.json)),
    ),
  ).join(".");
  const a = await send({
    op: wallet ? "start" : "resume",
    address: v.address,
    tag,
    key: wallet?.privateKey,
  });
  if (
    !a ||
    a.address !== v.address ||
    !(a.remaining > 0 && a.remaining <= 900000)
  )
    return null;
  activeId = a.id;
  const signer: Signer = {
    address: v.address,
    async signTransaction(tx) {
      if (activeId !== a.id) throw Error("Locked");
      const raw = await send({ op: "sign", id: a.id, tx });
      if (!raw || activeId !== a.id) throw Error("Locked");
      return raw;
    },
  };
  return { signer, remaining: a.remaining as number };
}
