import {stables} from "./requestAssets";
import { Interface, parseUnits, formatUnits, toQuantity } from "ethers";
import { request, check } from "./payments";
export const router = "0x59Ca63b6C1e0B42377edB27d93AA9c1a211f1cb1";
export const factory = "0x2654735749d263ae355565a448d75c7d4184646b";
export const tokens: Record<string, string> = {
  tQMS: "0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34",
  WETH: "0x43D7c8434A5290a32C8725224870ad6f85132a31",
  WQMS: "0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34",
  ...stables,
  WBTC: "0x5eBfE302200a5b22E182a5C0D10444Fe44b2A678",
};
export const pools: Record<string, string> = {
  "WETH-tQMS": "0xe9c81131E4165075aA6697869bE558450B2F35E7",
  "WBTC-WETH": "0x459e79FB4b44b97504942BeeEE08f947b721C5Bd",
  "USDC-tQMS": "0x4B27678442acd1C273dbA99E250eFdc6FEEBdB10",
  "USDT-tQMS": "0x9e8529d158E1FcCF8fb4187C1c732E7aAF01Ae98",
  "WBTC-tQMS": "0x88E0b9C54AA4B8C7EF85E4bfCB0A1931ae70BD25",
  "USDC-USDT": "0x4aE472f37d948a0B5Cb619868300e50217E31F10",
};
export const assets = ["tQMS", "USDT", "WETH", "WBTC", "WQMS", "USDC"];
export const decimals = (a: string) =>
  ["tQMS", "WQMS", "WETH"].includes(a) ? 18 : a === "WBTC" ? 8 : 6;
export const poolFor = (a: string, b: string) =>
  pools[
    [a, b]
      .map((s) => (s === "WQMS" ? "tQMS" : s))
      .sort()
      .join("-")
  ];
export const abi = new Interface(
  [
    "deposit() payable",
    "withdraw(uint256)",
    "totalSupply() returns(uint256)",
    "removeLiquidity(address,address,uint256,uint256,uint256,address,uint256)",
    "removeLiquidityETH(address,uint256,uint256,uint256,address,uint256)",
    "factory() returns(address)",
    "WQMS() returns(address)",
    "getPair(address,address) returns(address)",
    "getReserves() returns(uint112,uint112,uint32)",
    "getAmountsOut(uint256,address[]) returns(uint256[])",
    "balanceOf(address) returns(uint256)",
    "allowance(address,address) returns(uint256)",
    "approve(address,uint256) returns(bool)",
    "transfer(address,uint256) returns(bool)",
    "swapExactTokensForETH(uint256,uint256,address[],address,uint256)",
    "swapExactETHForTokens(uint256,address[],address,uint256)",
    "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)",
    "addLiquidity(address,address,uint256,uint256,uint256,uint256,address,uint256)",
    "addLiquidityETH(address,uint256,uint256,uint256,address,uint256)",
  ].map((s) => "function " + s),
);
export async function read(to: string, name: string, args: unknown[] = []) {
  const result = await request("eth_call", [
    { to, data: abi.encodeFunctionData(name, args) },
    "latest",
  ]);
  return abi.decodeFunctionResult(name, result);
}
const min = (n: bigint) => (n * BigInt(995) + BigInt(999)) / BigInt(1000);
export async function walletFunds(account: string, pair: string[]) {
  await check(account);
  const [first, second, gas] = await Promise.all([
    ...pair.map(async (symbol) =>
      symbol === "tQMS"
        ? BigInt(await request("eth_getBalance", [account, "latest"]))
        : BigInt((await read(tokens[symbol], "balanceOf", [account]))[0]),
    ),
    request("eth_gasPrice")
      .then((v: string) => BigInt(v))
      .catch(() => null),
  ]);
  return { raw: [first!, second!] as bigint[], gas: gas as bigint | null };
}
export function maximum(
  pair: string[],
  funds: Awaited<ReturnType<typeof walletFunds>>,
  pool: boolean,
  ratio?: bigint[],
) {
  const limit = funds.raw.map((v, i) =>
    pair[i] !== "tQMS"
      ? v
      : funds.gas === null
        ? BigInt(0)
        : v - funds.gas * BigInt(pool ? 550000 : 350000),
  );
  let n = limit[0];
  if (pool) {
    if (!ratio || !ratio[1]) return "";
    const cap = (limit[1] * ratio[0]) / ratio[1];
    if (n > cap) n = cap;
    if ((n * ratio[1]) / ratio[0] <= BigInt(0)) return "";
  }
  return n > BigInt(0) ? formatUnits(n, decimals(pair[0])) : "";
}
export async function reserves(pair: string[]): Promise<bigint[]> {
  const [a, b] = pair;
  const [r, s] = await read(poolFor(a, b), "getReserves");
  if (!r || !s) throw Error();
  return BigInt(tokens[a]) < BigInt(tokens[b]) ? [r, s] : [s, r];
}
export async function preview(
  account: string,
  pair: string[],
  amount: string,
  pool: boolean,
) {
  await check(account);
  const [a, b] = pair,
    x = tokens[a],
    y = tokens[b],
    input = parseUnits(amount, decimals(a));
  if (input <= BigInt(0) || !x || !y || a === b) throw Error();
  if (x === y) {
    if (pool) throw Error();
    return {
      a,
      b,
      x,
      y,
      input,
      output: input,
      path: [x],
      symbols: [a, b],
      formatted: formatUnits(input, 18),
    };
  }
  const direct = poolFor(a, b);
  if (pool && !direct) throw Error();
  const symbols = direct ? [a, b] : [a, "tQMS", b],
    path = symbols.map((s) => tokens[s]);
  const [f, w, ...pairs] = await Promise.all([
    read(router, "factory"),
    read(router, "WQMS"),
    ...path.slice(1).map((v, i) => read(factory, "getPair", [path[i], v])),
  ]);
  if (
    f[0].toLowerCase() !== factory ||
    w[0] !== tokens.tQMS ||
    pairs.some((v, i) => v[0] !== poolFor(symbols[i], symbols[i + 1]))
  )
    throw Error();
  let output: bigint;
  if (pool) {
    const [r, s] = await reserves(pair);
    output = (input * s) / r;
  } else
    output = (await read(router, "getAmountsOut", [input, path]))[0][
      path.length - 1
    ];
  if (!min(output) || !min(input)) throw Error();
  return {
    a,
    b,
    x,
    y,
    input,
    output,
    path,
    symbols,
    formatted: formatUnits(output, decimals(b)),
  };
}
export async function plan(
  account: string,
  pair: string[],
  amount: string,
  pool: boolean,
  bps = 50,
) {
  const min = (n: bigint) => floorLimit(n, bps);
  const { a, b, x, y, input, output, path, symbols } = await preview(
    account,
    pair,
    amount,
    pool,
  );
  const end = Math.floor(Date.now() / 1000) + 300;
  if (x === y) {
    const deposit = a === "tQMS";
    const raw = deposit
      ? BigInt(await request("eth_getBalance", [account, "latest"]))
      : (await read(x, "balanceOf", [account]))[0];
    if (input > raw) throw Error("balance");
    const tx = {
      from: account,
      to: x,
      value: deposit ? toQuantity(input) : "0x0",
      data: deposit
        ? abi.encodeFunctionData("deposit")
        : abi.encodeFunctionData("withdraw", [input]),
    };
    const fee = await gasFee(tx);
    return {
      tx,
      fee,
      impact: 0,
      approval: "",
      permissions: [] as string[],
      route: symbols.join(" → "),
      end,
      output: formatUnits(input, 18),
      minimum: formatUnits(input, 18) + " " + b,
    };
  }
  let to = router,
    value = BigInt(0),
    method = "",
    args: unknown[] = [],
    approval = "";
  const amounts = [input, output];
  await Promise.all(
    (pool ? [0, 1] : [0]).map(async (i) => {
      const balance =
        pair[i] === "tQMS"
          ? BigInt(await request("eth_getBalance", [account, "latest"]))
          : (await read(tokens[pair[i]], "balanceOf", [account]))[0];
      if (balance < amounts[i]) throw Error("balance");
    }),
  );
  const permissions: string[] = [];
  for (const i of pool ? [0, 1] : [0]) {
    if (pair[i] === "tQMS") continue;
    const token = tokens[pair[i]];
    if ((await read(token, "allowance", [account, router]))[0] < amounts[i]) {
      permissions.push(pair[i]);
      if (approval) continue;
      approval = pair[i];
      to = token;
      method = "approve";
      args = [router, amounts[i]];
    }
  }
  if (!approval) {
    if (pool) {
      if (pair.includes("tQMS")) {
        const i = a === "tQMS" ? 1 : 0;
        value = amounts[1 - i];
        method = "addLiquidityETH";
        args = [
          tokens[pair[i]],
          amounts[i],
          min(amounts[i]),
          min(value),
          account,
          end,
        ];
      } else {
        method = "addLiquidity";
        args = [x, y, input, output, min(input), min(output), account, end];
      }
    } else {
      args = [min(output), path, account, end];
      if (a === "tQMS") {
        value = input;
        method = "swapExactETHForTokens";
      } else {
        args.unshift(input);
        method =
          b === "tQMS" ? "swapExactTokensForETH" : "swapExactTokensForTokens";
      }
    }
  }
  const tx = {
    from: account,
    to,
    value: toQuantity(value),
    data: abi.encodeFunctionData(method, args),
  };
  const projection = pool
    ? await projectDeposit(account, pair, input, output)
    : undefined;
  const fee = await gasFee(tx);
  const impact = pool
    ? null
    : await priceImpact(symbols, input, output).catch(() => null);
  return {
    tx,
    fee,
    impact,
    approval,
    permissions,
    projection,
    route: symbols.join(" → "),
    end,
    output: formatUnits(output, decimals(b)),
    minimum:
      (pool ? formatUnits(min(input), decimals(a)) + " " + a + " + " : "") +
      formatUnits(min(output), decimals(b)) +
      " " +
      b,
  };
}

export function floorLimit(n: bigint, bps: number) {
  if (![10, 50, 100].includes(bps)) throw Error();
  return (n * BigInt(10000 - bps) + BigInt(9999)) / BigInt(10000);
}
export async function gasFee(tx: object) {
  const gas = await request("eth_estimateGas", [tx]);
  const price = await request("eth_gasPrice").catch(() => null);
  return price && gas ? formatUnits(BigInt(gas) * BigInt(price), 18) : "—";
}
export async function priceImpact(symbols: string[], input: bigint, output: bigint) {
  let top = input,
    bottom = BigInt(1);
  for (let i = 1; i < symbols.length; i++) {
    const [a, b] = await reserves(symbols.slice(i - 1, i + 1));
    top *= b;
    bottom *= a;
  }
  return Number(((top - output * bottom) * BigInt(1000000)) / top) / 1000000;
}
// Qwap mints LP using the smaller of the two proportional deposits.
async function projectDeposit(
  account: string,
  pair: string[],
  x: bigint,
  y: bigint,
) {
  const id = poolFor(pair[0], pair[1]);
  const [[supply], [owned], [a, b]] = await Promise.all([
    read(id, "totalSupply"),
    read(id, "balanceOf", [account]),
    reserves(pair),
  ]);
  const total = BigInt(supply),
    balance = BigInt(owned);
  const left = (x * total) / a,
    right = (y * total) / b;
  const minted = left < right ? left : right;
  if (!minted || balance > total) throw Error("Invalid LP estimate");
  return { minted, share: Number(balance + minted) / Number(total + minted) };
}
export async function position(account: string, key: string) {
  const pair = key.split("-"),
    id = pools[key];
  if (!id) throw Error();
  const [bal, total, ratio] = await Promise.all([
    read(id, "balanceOf", [account]),
    read(id, "totalSupply"),
    reserves(pair),
  ]);
  return { id, pair, balance: BigInt(bal[0]), total: BigInt(total[0]), ratio };
}
export type Position = Awaited<ReturnType<typeof position>>;
export async function withdrawal(
  account: string,
  key: string,
  liquidity: bigint,
  bps: number,
) {
  const { id, pair, total, balance, ratio } = await position(account, key);
  if (liquidity <= BigInt(0) || liquidity > balance || !total) throw Error();
  const [a, b] = pair.map((t) => tokens[t]);
  const [f, w, p, allowed] = await Promise.all([
    read(router, "factory"),
    read(router, "WQMS"),
    read(factory, "getPair", [a, b]),
    read(id, "allowance", [account, router]),
  ]);
  if (f[0].toLowerCase() !== factory || w[0] !== tokens.tQMS || p[0] !== id)
    throw Error();
  const outputs = ratio.map((v) => (v * liquidity) / total);
  const limits = outputs.map((n) => floorLimit(n, bps));
  if (limits.some((n) => n <= BigInt(0))) throw Error();
  const end = Math.floor(Date.now() / 1000) + 300;
  const approval = allowed[0] < liquidity,
    native = pair[1] === "tQMS";
  const data = approval
    ? abi.encodeFunctionData("approve", [router, liquidity])
    : abi.encodeFunctionData(
        native ? "removeLiquidityETH" : "removeLiquidity",
        [...(native ? [a] : [a, b]), liquidity, ...limits, account, end],
      );
  const tx = { from: account, to: approval ? id : router, data, value: "0x0" };
  await check(account);
  if (balance > total) throw Error("Invalid pool balance");
  const remaining = balance - liquidity;
  const share = remaining ? Number(remaining) / Number(total - liquidity) : 0;
  return {
    tx,
    end,
    approval,
    fee: await gasFee(tx),
    outputs,
    limits,
    remaining,
    share,
    bps,
  };
}

const events = new Interface([
  "event Deposit(address indexed dst,uint256 wad)",
  "event Withdrawal(address indexed src,uint256 wad)",
  "event Swap(address indexed sender,uint256 amount0In,uint256 amount1In,uint256 amount0Out,uint256 amount1Out,address indexed to)",
  "event Mint(address indexed sender,uint256 amount0,uint256 amount1)",
  "event Burn(address indexed sender,uint256 amount0,uint256 amount1,address indexed to)",
]);
export function settled(
  m: NonNullable<import("./payments").Tx["market"]>,
  logs: any[],
) {
  if (
    m.first !== m.second &&
    tokens[m.first] === tokens.WQMS &&
    tokens[m.second] === tokens.WQMS
  ) {
    for (const log of logs) {
      if (log.address.toLowerCase() !== tokens.WQMS.toLowerCase()) continue;
      const event = events.parseLog(log);
      if (event?.name === (m.first === "tQMS" ? "Deposit" : "Withdrawal")) {
        const amount = formatUnits(event.args[1], 18);
        return { amount, market: { ...m, actual: true, quote: amount } };
      }
    }
    return {};
  }
  const swap = m.kind === "Swap",
    name = swap ? "Swap" : m.kind === "Liquidity" ? "Mint" : "Burn";
  const a = poolFor(m.first, m.second) ? m.first : "tQMS",
    b = m.second,
    id = poolFor(a, b);
  const i = BigInt(tokens[a]) < BigInt(tokens[b]) ? 0 : 1;
  for (const l of logs) {
    if (!id || l.address.toLowerCase() !== id.toLowerCase()) continue;
    const event = events.parseLog(l);
    if (event?.name !== name) continue;
    const output = event.args[(swap ? 4 : 2) - i];
    if (!output) continue;
    return {
      ...(swap ? {} : { amount: formatUnits(event.args[1 + i], decimals(a)) }),
      market: {
        ...m,
        original: m.quote,
        actual: true,
        quote: formatUnits(output, decimals(b)),
      },
    };
  }
  return {};
}
