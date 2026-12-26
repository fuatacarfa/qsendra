import { Interface, parseUnits, getAddress } from "ethers";
export const stables = {
  USDT: "0x5D1386fC130143F92511bC2D18124D3E414ed429",
  USDC: "0xDd4D61DF875cc613E1372c78827a5F4C2741bf11",
};
export type Stable = keyof typeof stables;
export type Asset = "tQMS" | Stable;
export function asset(s: unknown): Asset {
  if (s === "tQMS" || s === "USDT" || s === "USDC") return s;
  throw Error("Invalid payment link.");
}
export function rawAmount(amount: string, s: Asset) {
  if (
    !/^\d{1,40}(\.\d{1,18})?$/.test(amount) ||
    (asset(s) !== "tQMS" && (amount.split(".")[1]?.length || 0) > 6)
  )
    throw Error(
      s === "tQMS"
        ? "Enter a positive amount with up to 18 decimal places."
        : "Use up to 6 decimal places.",
    );
  const n = parseUnits(amount, s === "tQMS" ? 18 : 6);
  if (n <= BigInt(0))
    throw Error("Enter a positive amount with up to 18 decimal places.");
  return n;
}
export const erc = new Interface([
  "function transfer(address,uint256)",
  "event Transfer(address indexed from,address indexed to,uint256 value)",
]);
export function transferData(to: string, value: bigint) {
  return erc.encodeFunctionData("transfer", [to, value]);
}
export function tokenTransfer(symbol: Stable, tx: any, r: any) {
  const contract = stables[symbol];
  if (
    !contract ||
    getAddress(tx.to) !== contract ||
    getAddress(r.to) !== contract ||
    getAddress(tx.from) !== getAddress(r.from) ||
    BigInt(tx.value) !== BigInt(0)
  )
    throw Error();
  const [to, n] = erc.decodeFunctionData("transfer", tx.input);
  if (n <= BigInt(0) || transferData(to, n) !== tx.input.toLowerCase())
    throw Error();
  if (r.status === "0x1") {
    const logs = r.logs.filter(
      (l: any) =>
        getAddress(l.address) === contract &&
        l.topics[0] === erc.getEvent("Transfer")!.topicHash,
    );
    if (logs.length !== 1 || logs[0].removed) throw Error();
    const [from, recipient, amount] = erc.decodeEventLog(
      "Transfer",
      logs[0].data,
      logs[0].topics,
    );
    if (from !== getAddress(tx.from) || recipient !== to || amount !== n)
      throw Error();
  }
  return { to, n };
}
