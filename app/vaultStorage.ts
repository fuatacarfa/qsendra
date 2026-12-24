import { getAddress } from "ethers";
export const storeKey = "qsendra-testnet-v1";
export type Vault = {
  version: "Qsendra-19480-v1";
  address: string;
  json: string;
  device?: { id: string; json: string };
};
export function parseBackup(text: string): Vault {
  if (text.length > 8192) throw Error();
  const v = JSON.parse(text);
  if (v.version !== "Qsendra-19480-v1" || getAddress(v.address) !== v.address)
    throw Error();
  return {
    version: v.version,
    address: v.address,
    json: validated(v.json, v.address),
  };
}
export function validated(json: string, address: string) {
  const v = JSON.parse(json),
    c = v.Crypto,
    k = c.kdfparams;
  if (
    v.version !== 3 ||
    v.address !== address.slice(2).toLowerCase() ||
    c.kdf !== "scrypt" ||
    k.n !== 131072 ||
    k.r !== 8 ||
    k.p !== 1 ||
    k.dklen !== 32 ||
    c.cipher !== "aes-128-ctr" ||
    ![c.mac, c.ciphertext, k.salt].every((x) => /^[0-9a-f]{64}$/.test(x)) ||
    !/^[0-9a-f]{32}$/.test(c.cipherparams.iv)
  )
    throw Error();
  return JSON.stringify({
    version: 3,
    address: v.address,
    Crypto: {
      cipher: c.cipher,
      cipherparams: { iv: c.cipherparams.iv },
      ciphertext: c.ciphertext,
      kdf: "scrypt",
      kdfparams: { n: 131072, r: 8, p: 1, dklen: 32, salt: k.salt },
      mac: c.mac,
    },
  });
}
export function current(): Vault | null {
  const text = localStorage.getItem(storeKey);
  if (!text) return null;
  const v = parseBackup(text),
    device = JSON.parse(text).device;
  if (device)
    v.device = { id: device.id, json: validated(device.json, v.address) };
  return v;
}
