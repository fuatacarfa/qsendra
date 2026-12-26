import {stables,transferData,rawAmount} from "./requestAssets";
import { formatEther, getAddress, toQuantity, Transaction } from "ethers";
import { chain, check, internal, request, type Tx } from "./payments";
import { guard, rpcRead } from "./network";

const unavailable = "Use your wallet’s activity screen to speed up or cancel.";
const changed = "Transaction unavailable or already processed.";
const bump = (n: bigint) => (n * BigInt(125) + BigInt(99)) / BigInt(100);
const max = (a: bigint, b: bigint) => (a > b ? a : b);
export async function proposal(row: Tx, cancel: boolean) {
  const hash = row.hash;
  if (
    row.status !== "Pending" ||
    row.previous ||
    !/^0x[0-9a-f]{64}$/i.test(hash)
  )
    throw Error(changed);
  await check(row.from);
  await guard();
  const [t, receipt, nonce, price] = await Promise.all([
    rpcRead("eth_getTransactionByHash", [hash]),
    rpcRead("eth_getTransactionReceipt", [hash]),
    rpcRead("eth_getTransactionCount", [row.from, "latest"]),
    rpcRead("eth_gasPrice"),
  ]);
  if (
    !t ||
    receipt !== null ||
    t.blockNumber !== null ||
    t.hash?.toLowerCase() !== hash.toLowerCase() ||
    getAddress(t.from) !== row.from ||
    !t.to ||
    !t.nonce ||
    BigInt(nonce) > BigInt(t.nonce) ||
    (t.chainId != null && Number(t.chainId) !== 19480)
  )
    throw Error(changed);
  if (
    !cancel &&
    (getAddress(t.to) !== getAddress(row.token?stables[row.token]:row.to) ||
      (row.token && transferData(row.to,rawAmount(row.amount,row.token))!==t.input) ||
      (row.data ?? "0x").toLowerCase() !== t.input.toLowerCase() ||
      BigInt(row.value ?? -1) !== BigInt(t.value) ||
      (row.expires && row.expires <= Date.now() / 1000 + 20))
  )
    throw Error(changed);
  if (
    ![0, 2].includes(Number(t.type ?? 0)) ||
    (internal && Number(t.type) === 2)
  )
    throw Error(unavailable);
  const gas = cancel ? BigInt(21000) : BigInt(t.gas);
  const fields = {
    from: row.from,
    to: cancel ? row.from : getAddress(t.to),
    data: cancel ? "0x" : t.input,
    value: cancel ? "0x0" : t.value,
    gas: toQuantity(gas),
    nonce: toQuantity(t.nonce),
    chainId: chain,
  };
  const fees =
    Number(t.type) === 2
      ? {
          maxPriorityFeePerGas: toQuantity(
            bump(BigInt(t.maxPriorityFeePerGas)) + BigInt(1),
          ),
          maxFeePerGas: toQuantity(
            max(bump(BigInt(t.maxFeePerGas)) + BigInt(1), BigInt(price)),
          ),
        }
      : { gasPrice: toQuantity(max(bump(BigInt(t.gasPrice)), BigInt(price))) };
  const cap = BigInt(fees.gasPrice ?? fees.maxFeePerGas);
  if (cap <= BigInt(0) || gas < BigInt(21000) || gas > BigInt(3000000))
    throw Error(changed);
  return {
    tx: { ...fields, ...fees },
    cancel,
    hash,
    fee: formatEther(cap * gas),
  };
}
export type Proposal = Awaited<ReturnType<typeof proposal>>;
export async function replace(row: Tx, p: Proposal): Promise<string> {
  const fresh = await proposal(row, p.cancel);
  if (JSON.stringify(fresh) !== JSON.stringify(p))
    throw Error("Details changed. Review again.");
  const tx = p.tx;
  if (internal)
    return request("eth_sendTransaction", [
      { ...tx, replaceHash: p.hash, cancel: p.cancel },
    ]);
  // Never hand an injected wallet a replacement via sendTransaction: some ignore nonce.
  let signed;
  try {
    signed = await request("eth_signTransaction", [tx]);
  } catch (e: any) {
    throw Error(Number(e.code) === 4001 ? "Request cancelled." : unavailable);
  }
  const raw = typeof signed === "string" ? signed : signed?.raw;
  if (!raw) throw Error(unavailable);
  const parsed = Transaction.from(raw);
  if (
    parsed.from !== row.from ||
    parsed.chainId !== BigInt(19480) ||
    parsed.nonce !== Number(tx.nonce) ||
    parsed.to !== tx.to ||
    parsed.value !== BigInt(tx.value) ||
    parsed.data !== tx.data ||
    parsed.gasLimit !== BigInt(tx.gas) ||
    (tx.gasPrice
      ? parsed.type !== 0 || parsed.gasPrice !== BigInt(tx.gasPrice)
      : parsed.type !== 2 ||
        parsed.maxFeePerGas !== BigInt(tx.maxFeePerGas) ||
        parsed.maxPriorityFeePerGas !== BigInt(tx.maxPriorityFeePerGas))
  )
    throw Error(unavailable);
  await check(row.from);
  await guard();
  if ((await rpcRead("eth_getTransactionReceipt", [row.hash])) !== null)
    throw Error(changed);
  const hash = await rpcRead("eth_sendRawTransaction", [raw]);
  if (hash !== parsed.hash) throw Error("Check wallet activity");
  return hash;
}
