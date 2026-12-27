export function feedback(e: any, fallback = "Please try again.") {
  const reason = String(e?.shortMessage || e?.message || "");
  if (Number(e?.code) === 4001 || /user rejected/i.test(reason))
    return "Request cancelled.";
  if (
    /out.?of.?funds|insufficient funds|insufficient balance|exceeds balance/i.test(
      reason,
    )
  )
    return "Insufficient balance for amount and network fee.";
  if (/insufficient_liquidity/i.test(reason)) return "Not enough liquidity.";
  if (/insufficient_output|expired|slippage/i.test(reason))
    return "Quote changed. Review again.";
  if (e?.name === "TimeoutError" || /failed to fetch|networkerror|QMS RPC unavailable/i.test(reason))
    return "QMS RPC unavailable";
  return e?.rpcFault ? "Please try again." : fallback;
}
