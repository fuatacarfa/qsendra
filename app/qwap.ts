import { Interface, parseUnits, formatUnits, toQuantity } from "ethers";
import { request, check } from "./payments";
export const router = "0x59Ca63b6C1e0B42377edB27d93AA9c1a211f1cb1";
export const factory = "0x2654735749d263ae355565a448d75c7d4184646b";
export const tokens: Record<string, string> = {
  tQMS: "0x9AA510295aC664A3d5A3182a3eFe959DE2B12c34",
  USDC: "0xDd4D61DF875cc613E1372c78827a5F4C2741bf11",
  USDT: "0x5D1386fC130143F92511bC2D18124D3E414ed429",
  WBTC: "0x5eBfE302200a5b22E182a5C0D10444Fe44b2A678",
};
const pools: Record<string, string> = {
  "USDC-tQMS": "0x4B27678442acd1C273dbA99E250eFdc6FEEBdB10",
  "USDT-tQMS": "0x9e8529d158E1FcCF8fb4187C1c732E7aAF01Ae98",
  "WBTC-tQMS": "0x88E0b9C54AA4B8C7EF85E4bfCB0A1931ae70BD25",
  "USDC-USDT": "0x4aE472f37d948a0B5Cb619868300e50217E31F10",
};
export const assets = Object.keys(tokens);
export const decimals = (a: string) =>
  a === "tQMS" ? 18 : a === "WBTC" ? 8 : 6;
export const poolFor = (a: string, b: string) => pools[[a, b].sort().join("-")];
export const abi = new Interface(
  [
    "factory() returns(address)",
    "WQMS() returns(address)",
    "getPair(address,address) returns(address)",
    "getReserves() returns(uint112,uint112,uint32)",
    "getAmountsOut(uint256,address[]) returns(uint256[])",
    "balanceOf(address) returns(uint256)",
    "allowance(address,address) returns(uint256)",
    "approve(address,uint256) returns(bool)",
    "swapExactTokensForETH(uint256,uint256,address[],address,uint256)",
    "swapExactETHForTokens(uint256,address[],address,uint256)",
    "swapExactTokensForTokens(uint256,uint256,address[],address,uint256)",
    "addLiquidity(address,address,uint256,uint256,uint256,uint256,address,uint256)",
    "addLiquidityETH(address,uint256,uint256,uint256,address,uint256)",
  ].map((s) => "function " + s),
);
async function read(to: string, name: string, args: unknown[] = []) {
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
) {
  const { a, b, x, y, input, output, path, symbols } = await preview(
    account,
    pair,
    amount,
    pool,
  );
  const end = Math.floor(Date.now() / 1000) + 300;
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
  for (const i of pool ? [0, 1] : [0]) {
    if (pair[i] === "tQMS") continue;
    const token = tokens[pair[i]];
    if ((await read(token, "allowance", [account, router]))[0] < amounts[i]) {
      approval = pair[i];
      to = token;
      method = "approve";
      args = [router, amounts[i]];
      break;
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
  await request("eth_estimateGas", [tx]);
  return {
    tx,
    approval,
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
