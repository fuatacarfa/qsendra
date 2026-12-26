import { tokenTransfer, type Asset, rawAmount } from "./requestAssets";
import { address, chain, units, type Tx } from "./payments";

export type InvoiceWindow = {
  token?: Asset;
  id: string;
  account: string;
  amount: string;
  createdAt: number;
  paid?: boolean;
  linkedHash?: string;
};
export type PaymentCandidate = {
  invoiceId: string;
  hash: string;
  ambiguous: boolean;
};

// Candidates are suggestions only. A matching value is never proof of invoice intent.
// Callers must verify the receipt and transaction again before manual linking.
export function paymentCandidates(
  network: string,
  bills: InvoiceWindow[],
  transfers: Tx[],
  now: number,
): PaymentCandidate[] {
  if (network !== chain || !Number.isSafeInteger(now)) return [];
  const taken = new Set(
    bills.map((b) => b.linkedHash?.toLowerCase()).filter(Boolean),
  );
  const hits = new Map<string, { invoiceId: string; hash: string }>();
  const ids = new Map<string, number>(),
    hashes = new Map<string, number>();
  for (const bill of bills) {
    if (
      (bill.token && bill.token !== "tQMS") ||
      bill.paid ||
      bill.linkedHash ||
      !Number.isSafeInteger(bill.createdAt) ||
      bill.createdAt <= 0 ||
      bill.createdAt > now
    )
      continue;
    for (const tx of transfers) {
      if (
        tx.status !== "Confirmed" ||
        tx.market ||
        tx.legacy ||
        tx.cancelled ||
        tx.cancelling ||
        tx.approval ||
        tx.archived ||
        !Number.isSafeInteger(tx.block) ||
        !tx.block ||
        tx.block < 1 ||
        !Number.isSafeInteger(tx.time) ||
        tx.time < bill.createdAt ||
        tx.time > now ||
        !/^0x[0-9a-f]{64}$/i.test(tx.hash)
      )
        continue;
      const hash = tx.hash.toLowerCase(),
        key = bill.id + "/" + hash;
      if (taken.has(hash) || hits.has(key)) continue;
      try {
        const recipient = address(bill.account);
        if (
          address(tx.to) !== recipient ||
          address(tx.from) === recipient ||
          tx.token ||
          units(bill.amount) !== units(tx.amount)
        )
          continue;
      } catch {
        continue;
      }
      hits.set(key, { invoiceId: bill.id, hash });
      ids.set(bill.id, (ids.get(bill.id) || 0) + 1);
      hashes.set(hash, (hashes.get(hash) || 0) + 1);
    }
  }
  return Array.from(hits.values(), (hit) => ({
    ...hit,
    ambiguous: ids.get(hit.invoiceId)! > 1 || hashes.get(hit.hash)! > 1,
  }));
}

import { rpcRead } from "./network";
export async function verifyPayment(
  b: InvoiceWindow,
  hash: string,
  rpc = rpcRead,
) {
  if (
    !/^0x[0-9a-f]{64}$/.test(hash) ||
    !Number.isSafeInteger(b.createdAt) ||
    b.createdAt <= 0
  )
    throw Error();
  const [net, t, r] = await Promise.all([
    rpc("eth_chainId"),
    rpc("eth_getTransactionByHash", [hash]),
    rpc("eth_getTransactionReceipt", [hash]),
  ]);
  if (
    net !== chain ||
    t.hash.toLowerCase() !== hash ||
    r.transactionHash.toLowerCase() !== hash ||
    r.status !== "0x1" ||
    !t.blockNumber ||
    r.blockNumber !== t.blockNumber ||
    address(t.from) === address(b.account) ||
    address(r.from) !== address(t.from) ||
    address(r.to) !== address(t.to)
  )
    throw Error();
  if (b.token && b.token !== "tQMS") {
    const parsed = tokenTransfer(b.token, t, r);
    if (
      parsed.to !== address(b.account) ||
      parsed.n !== rawAmount(b.amount, b.token)
    )
      throw Error();
  } else if (
    t.input !== "0x" ||
    address(t.to) !== address(b.account) ||
    BigInt(t.value) !== units(b.amount)
  )
    throw Error();
  const block = await rpc("eth_getBlockByNumber", [t.blockNumber, false]);
  const time = Number(block.timestamp) * 1000;
  if (
    !/^0x[0-9a-f]{64}$/i.test(block.hash) ||
    block.hash !== r.blockHash ||
    block.hash !== t.blockHash ||
    block.number !== t.blockNumber ||
    !block.transactions.includes(hash) ||
    !Number.isSafeInteger(time) ||
    time < b.createdAt ||
    time > Date.now() + 60000
  )
    throw Error();
  return { from: address(t.from), time };
}
