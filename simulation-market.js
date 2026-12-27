// Bundled only by demo.cjs. No RPC transport, signing or persistence.
import { abi, tokens, poolFor, decimals, assets, factory } from "./app/qwap";
import { pools as pairs } from "./app/qwap";
import { spotPrices } from "./app/valuation";
import { formatUnits, parseUnits } from "ethers";
const symbol = (address) =>
  assets.find((a) => a !== "tQMS" && tokens[a] === address);
const shares = {},
  supply = {};
const funds = {},
  permissions = {},
  pools = {};
for (const a of assets) {
  funds[a] = location.search === "?start=empty" ? 0n : parseUnits(a === "WBTC" ? "0.15" : "2500", decimals(a));
  for (const b of assets) {
    const id = poolFor(a, b);
    if (!id || pools[id]) continue;
    pools[id] = {};
    shares[id] = 0n;
    supply[id] = 10n ** 24n;
    for (const t of [a, b].map((s) => (s === "tQMS" ? "WQMS" : s)))
      pools[id][t] = parseUnits(t === "WBTC" ? "10" : t === "WQMS" ? "2000000" : "1000000", decimals(t));
  }
}
function swap(amount, path, apply = false) {
  const amounts = [amount];
  for (let i = 1; i < path.length; i++) {
    const a = symbol(path[i - 1]),
      b = symbol(path[i]),
      r = pools[poolFor(a, b)];
    const out = (amount * 997n * r[b]) / (r[a] * 1000n + amount * 997n);
    if (apply) {
      r[a] += amount;
      r[b] -= out;
    }
    amounts.push(out);
    amount = out;
  }
  return amounts;
}
export function marketRead(tx) {
  const { name, args } = abi.parseTransaction(tx);
  const token = symbol(tx.to);
  let result;
  switch (name) {
    case "WQMS":
      result = [tokens.tQMS];
      break;
    case "factory":
      result = [factory];
      break;
    case "balanceOf":
      result = [funds[token] ?? shares[tx.to]];
      break;
    case "totalSupply":
      result = [supply[tx.to]];
      break;
    case "allowance":
      result = [permissions[token || tx.to] || 0n];
      break;
    case "getPair":
      result = [poolFor(symbol(args[0]), symbol(args[1]))];
      break;
    case "getAmountsOut":
      result = [swap(args[0], args[1])];
      break;
    case "getReserves": {
      const r = pools[tx.to];
      result = [
        ...Object.keys(r)
          .sort((a, b) => (BigInt(tokens[a]) < BigInt(tokens[b]) ? -1 : 1))
          .map((a) => r[a]),
        0,
      ];
      break;
    }
    default:
      throw Error(name);
  }
  return abi.encodeFunctionResult(name, result);
}
globalThis.simLP = {};
function recordMove(id, add, units, a, b, x, y) {
  const pair = Object.keys(pairs)
    .find((k) => pairs[k] === id)
    .split("-");
  const reserves = Object.entries(pairs).map(([key, address]) => {
    const symbols = key.split("-");
    return {
      pair: symbols,
      ratio: symbols.map((t) => pools[address][t === "tQMS" ? "WQMS" : t]),
    };
  });
  const prices = spotPrices(reserves);
  const amounts = pair.map((t) =>
    formatUnits((t === "tQMS" ? "WQMS" : t) === a ? x : y, decimals(t)),
  );
  const usd = amounts.reduce(
    (sum, n, i) => sum + Number(n) * prices[pair[i]],
    0,
  );
  const list = (globalThis.simLP[id] ??= []);
  list.push({
    hash: String(list.length),
    time: Date.now(),
    add,
    units,
    amounts,
    usd,
  });
}
export function marketWrite(tx, native) {
  const { name, args } = abi.parseTransaction(tx);
  const fee = 21000000000000n;
  if (native < fee + BigInt(tx.value)) throw Error("balance");
  if(name==="transfer"){
    const s=symbol(tx.to)
    if(!["USDT","USDC"].includes(s)||funds[s]<args[1])throw Error("balance")
    funds[s]-=args[1]
    return native-fee
  }
  if (name === "deposit") {
    funds.WQMS += BigInt(tx.value);
    return native - fee - BigInt(tx.value);
  }
  if (name === "withdraw") {
    if (args[0] > funds.WQMS) throw Error();
    funds.WQMS -= args[0];
    return native - fee + args[0];
  }
  if (name === "approve") {
    permissions[symbol(tx.to) || tx.to] = args[1];
    return native - fee;
  }
  const next = { ...funds, tQMS: native - fee };
  function spend(a, v) {
    if (next[a] < v || (a !== "tQMS" && (permissions[a] || 0n) < v))
      throw Error("balance");
    next[a] -= v;
  }
  if (name.startsWith("removeLiquidity")) {
    const eth = name === "removeLiquidityETH",
      a = symbol(args[0]),
      b = eth ? "WQMS" : symbol(args[1]),
      i = eth ? 1 : 2,
      id = poolFor(a, b),
      r = pools[id],
      n = args[i];
    if (n > shares[id] || n > (permissions[id] || 0n)) throw Error();
    const x = (r[a] * n) / supply[id],
      y = (r[b] * n) / supply[id];
    if (x < args[i + 1] || y < args[i + 2]) throw Error();
    next[a] += x;
    next[eth ? "tQMS" : b] += y;
    r[a] -= x;
    r[b] -= y;
    shares[id] -= n;
    supply[id] -= n;
    permissions[id] -= n;
    recordMove(id, false, n, a, b, x, y);
  } else if (name.startsWith("addLiquidity")) {
    const eth = name === "addLiquidityETH";
    const a = symbol(args[0]),
      b = eth ? "WQMS" : symbol(args[1]);
    const x = eth ? args[1] : args[2],
      y = eth ? BigInt(tx.value) : args[3];
    spend(a, x);
    spend(eth ? "tQMS" : b, y);
    const r = pools[poolFor(a, b)];
    const id = poolFor(a, b),
      sx = (x * supply[id]) / r[a],
      sy = (y * supply[id]) / r[b],
      minted = sx < sy ? sx : sy;
    if (!minted) throw Error();
    shares[id] += minted;
    supply[id] += minted;
    r[a] += x;
    r[b] += y;
    recordMove(id, true, minted, a, b, x, y);
  } else {
    const eth = name === "swapExactETHForTokens";
    const path = args[eth ? 1 : 2],
      x = eth ? BigInt(tx.value) : args[0];
    spend(eth ? "tQMS" : symbol(path[0]), x);
    const out = swap(x, path).at(-1);
    if (out < args[eth ? 0 : 1]) throw Error("quote");
    next[name === "swapExactTokensForETH" ? "tQMS" : symbol(path.at(-1))] +=
      out;
    swap(x, path, true);
  }
  for (const a of assets) if (next[a] < funds[a]) permissions[a] = 0n;
  Object.assign(funds, next);
  return next.tQMS;
}
