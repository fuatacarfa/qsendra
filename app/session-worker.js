// A single in-memory signer per origin. Never send a key back to a page.
import { checkIntent } from "./localWallet";
import { Wallet, getAddress } from "ethers";
const lifetime = 900000;
let active, timer;
const ports = new Set();
function clear() {
  clearTimeout(timer);
  if (!active) return;
  const id = active.id;
  active = undefined;
  for (const port of ports) port.postMessage({ locked: id });
}
function current() {
  if (
    active &&
    (Date.now() >= active.until ||
      Date.now() < active.created ||
      performance.now() >= active.end)
  )
    clear();
  return active;
}
self.onconnect = ({ ports: [port] }) => {
  ports.add(port);
  port.onmessage = async ({ data: m }) => {
    const reply = (value) => port.postMessage({ request: m.request, value });
    try {
      if (m.op === "leave") {
        ports.delete(port);
        port.close();
        return;
      }
      const s = current();
      if (m.op === "lock") {
        if (s && s.id === m.id) clear();
        return;
      }
      if (m.op === "start") {
        const wallet = new Wallet(m.key);
        if (wallet.address !== m.address) throw Error();
        clear();
        active = {
          wallet,
          tag: m.tag,
          id: crypto.randomUUID(),
          created: Date.now(),
          until: Date.now() + lifetime,
          end: performance.now() + lifetime,
        };
        timer = setTimeout(clear, lifetime);
      } else if (m.op === "sign") {
        if (
          !s ||
          s.id !== m.id ||
          m.tx?.chainId !== 19480 ||
          m.tx.type !== 0 ||
          !m.tx.to
        )
          throw Error();
        const { to, data, value, nonce, gasPrice, gasLimit } = m.tx;
        if (
          typeof value !== "bigint" ||
          value < 0n ||
          typeof data !== "string" ||
          !Number.isSafeInteger(nonce) ||
          nonce < 0 ||
          typeof gasPrice !== "bigint" ||
          gasPrice <= 0n ||
          typeof gasLimit !== "bigint" ||
          gasLimit < 21000n ||
          gasLimit > 3000000n
        )
          throw Error();
        checkIntent(s.wallet.address, getAddress(to), data, value);
        const raw = await s.wallet.signTransaction({
          to,
          data,
          value,
          nonce,
          gasPrice,
          gasLimit,
          type: 0,
          chainId: 19480,
        });
        if (s !== current()) throw Error();
        return reply(raw);
      } else if (m.op !== "resume") throw Error();
      const a = current();
      if (!a || a.tag !== m.tag || a.wallet.address !== m.address)
        return reply(null);
      reply({
        id: a.id,
        address: a.wallet.address,
        remaining: Math.min(a.until - Date.now(), a.end - performance.now()),
      });
    } catch {
      reply(null);
    }
  };
};
