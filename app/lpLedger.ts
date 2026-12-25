import { Interface, ZeroAddress, formatUnits } from "ethers";
import { rpcRead } from "./network";
import { explorer, chain, demo } from "./payments";
import { abi, pools, tokens, router, decimals, type Position } from "./qwap";
import { spotPrices } from "./valuation";
const events = new Interface([
  "event Transfer(address indexed from,address indexed to,uint256 value)",
  "event Mint(address indexed sender,uint256 a,uint256 b)",
  "event Burn(address indexed sender,uint256 a,uint256 b,address indexed to)",
]);
const same = (a: string, b: string) => a?.toLowerCase() === b?.toLowerCase();
export type Move = {
  hash: string;
  time: number;
  add: boolean;
  units: bigint;
  usd: number;
  amounts: string[];
};

export function ledger(moves: Move[], balance: bigint, current: number) {
  let held = BigInt(0),
    basis = 0,
    realized = 0;
  const seen = new Set<string>();
  for (const m of moves) {
    if (
      m.units <= BigInt(0) ||
      !Number.isFinite(m.usd) ||
      m.usd <= 0 ||
      seen.has(m.hash)
    )
      throw Error();
    seen.add(m.hash);
    if (m.add) {
      held += m.units;
      basis += m.usd;
    } else {
      if (m.units > held) throw Error();
      const sold = basis * (Number(m.units) / Number(held));
      realized += m.usd - sold;
      basis -= sold;
      held -= m.units;
    }
  }
  if (
    !moves.length ||
    held !== balance ||
    !Number.isFinite(current) ||
    current < 0
  )
    throw Error();
  return { moves, basis, realized, unrealized: current - basis };
}
function value(
  pair: string[],
  amounts: string[],
  prices: Record<string, number>,
) {
  return pair.reduce((n, s, i) => n + Number(amounts[i]) * prices[s], 0);
}
async function pricesAt(pair: string[], tag: string) {
  const need = pair.filter((s) => !["tQMS", "USDC", "USDT"].includes(s));
  if (pair.every((s) => ["USDT", "USDC"].includes(s))) return spotPrices([]);
  return spotPrices(
    await Promise.all(
      ["USDC", "USDT", ...need].map(async (s) => {
        const address = pools[s + "-tQMS"];
        const data = await rpcRead("eth_call", [
          { to: address, data: "0x0902f1ac" },
          tag,
        ]);
        const [a, b] = abi.decodeFunctionResult("getReserves", data);
        if (!a || !b) throw Error();
        return {
          pair: [s, "tQMS"],
          ratio: BigInt(tokens[s]) < BigInt(tokens.tQMS) ? [a, b] : [b, a],
        };
      }),
    ),
  );
}
async function movement(owner: string, p: Position, row: any): Promise<Move> {
  const hash = row.transaction_hash;
  if (
    !/^0x[0-9a-f]{64}$/i.test(hash) ||
    !same(row.token?.address_hash ?? row.token?.address, p.id)
  )
    throw Error();
  const [r, tx] = await Promise.all([
    rpcRead("eth_getTransactionReceipt", [hash]),
    rpcRead("eth_getTransactionByHash", [hash]),
  ]);
  if (
    !r ||
    r.status !== "0x1" ||
    !same(r.transactionHash, hash) ||
    !same(tx?.hash, hash) ||
    !same(r.from, owner) ||
    !same(tx.from, owner) ||
    !same(tx.to, router) ||
    !same(r.to, router) ||
    !r.blockHash ||
    r.blockHash !== tx.blockHash ||
    r.blockHash !== row.block_hash ||
    Number(r.blockNumber) !== row.block_number
  )
    throw Error();
  const call = abi.parseTransaction({ data: tx.input });
  if (
    !call ||
    ![
      "addLiquidity",
      "addLiquidityETH",
      "removeLiquidity",
      "removeLiquidityETH",
    ].includes(call.name) ||
    !same(call.args[call.args.length - 2], owner)
  )
    throw Error();
  const add = call.name.startsWith("add");
  const logs = r.logs
    .filter((l: any) => same(l.address, p.id))
    .map((l: any) => events.parseLog(l));
  const transfers = logs.filter(
    (e: any) =>
      e?.name === "Transfer" &&
      (same(e.args[0], owner) || same(e.args[1], owner)),
  );
  const changes = logs.filter(
    (e: any) => e?.name === "Mint" || e?.name === "Burn",
  );
  if (transfers.length !== 1 || changes.length !== 1) throw Error();
  const [from, to, units] = transfers[0].args,
    e = changes[0];
  if (
    !same(from, add ? ZeroAddress : owner) ||
    !same(to, add ? owner : p.id) ||
    units !== BigInt(row.total.value) ||
    e.name !== (add ? "Mint" : "Burn") ||
    !same(e.args[0], router)
  )
    throw Error();
  const first = BigInt(tokens[p.pair[0]]) < BigInt(tokens[p.pair[1]]) ? 1 : 2;
  const amounts = p.pair.map((s, i) =>
    formatUnits(e.args[i ? 3 - first : first], decimals(s)),
  );
  const prices = await pricesAt(p.pair, r.blockNumber);
  const time = Date.parse(row.timestamp);
  if (!Number.isFinite(time)) throw Error();
  return {
    hash,
    time,
    add,
    units,
    amounts,
    usd: value(p.pair, amounts, prices),
  };
}
export async function personal(
  owner: string,
  p: Position,
  prices: Record<string, number>,
  signal: AbortSignal,
) {
  if (p.balance === BigInt(0)) {
    if (!Object.values(pools).includes(p.id)) throw Error();
  }
  const current =
    p.balance === BigInt(0)
      ? 0
      : value(
          p.pair,
          p.pair.map((s, i) =>
            formatUnits((p.ratio[i] * p.balance) / p.total, decimals(s)),
          ),
          prices,
        );
  function finish(moves: Move[]) {
    const result = ledger(moves, p.balance, current);
    const [x, y] = p.pair.map((s, i) =>
      Number(formatUnits(p.ratio[i], decimals(s))),
    );
    return {
      ...result,
      model: demo
        ? null
        : attribution(
            moves,
            current,
            x,
            y,
            prices[p.pair[0]],
            prices[p.pair[1]],
          ),
    };
  }
  if (demo) return finish((globalThis as any).simLP[p.id]);
  if (
    !Object.values(pools).includes(p.id) ||
    !/^0x[0-9a-f]{40}$/i.test(owner) ||
    (await rpcRead("eth_chainId")) !== chain
  )
    throw Error();
  const res = await fetch(
    explorer + "/api/v2/addresses/" + owner + "/token-transfers?token=" + p.id,
    {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
      credentials: "omit",
      redirect: "error",
    },
  );
  if (!res.ok) throw Error();
  const page = await res.json();
  if (
    !Array.isArray(page.items) ||
    page.next_page_params !== null ||
    page.items.length > 50
  )
    throw Error();
  const rows = page.items.sort(
    (a: any, b: any) =>
      a.block_number - b.block_number || a.log_index - b.log_index,
  );
  const moves: Move[] = [];
  for (let i = 0; i < rows.length; i += 2) {
    signal.throwIfAborted();
    moves.push(
      ...(await Promise.all(
        rows.slice(i, i + 2).map((row: any) => movement(owner, p, row)),
      )),
    );
  }
  signal.throwIfAborted();
  const raw = await rpcRead("eth_call", [
    { to: p.id, data: abi.encodeFunctionData("balanceOf", [owner]) },
    "latest",
  ]);
  if (BigInt(raw) !== p.balance) throw Error();
  return finish(moves);
}

// Fractional withdrawals retire the same fraction of every remaining lot.
// Reprice each deposit along its fee-free constant-product curve.
export function attribution(
  moves: Move[],
  current: number,
  x: number,
  y: number,
  px: number,
  py: number,
) {
  if (![current, x, y, px, py].every((n) => Number.isFinite(n) && n > 0))
    return null;
  let held = BigInt(0),
    hold = 0,
    noFee = 0,
    curve = 0;
  for (const m of moves) {
    if (m.add) {
      const [a, b] = m.amounts.map(Number);
      if (!(a > 0 && b > 0)) return null;
      hold += a / x + b / y;
      const scale = Math.sqrt((a * b) / (x * y));
      curve += 2 * scale;
      noFee += scale * (x * px + y * py);
      held += m.units;
    } else {
      if (m.units > held || held <= BigInt(0)) return null;
      const left = Number(held - m.units) / Number(held);
      hold *= left;
      curve *= left;
      noFee *= left;
      held -= m.units;
    }
  }
  const il = curve / hold - 1,
    fees = current - noFee;
  if (
    !held ||
    !Number.isFinite(il) ||
    !Number.isFinite(fees) ||
    il > 1e-9 ||
    fees < -1e-9 * current
  )
    return null;
  return { il: Math.min(0, il), fees: Math.max(0, fees) };
}
