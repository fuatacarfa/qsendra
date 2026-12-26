import { pools } from "../../qwap";
import { build } from "./series";
export const maxDuration = 60;
const cache = new Map<
  string,
  { until: number; value: ReturnType<typeof build> }
>();
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams,
    pair = q.get("pair") || "",
    days = Number(q.get("days")),
    tvl = q.get("metric") === "tvl";
  if (!Object.hasOwn(pools, pair) || ![7, 30].includes(days))
    return new Response(null, { status: 400 });
  const key = pair + days + tvl;
  let hit = cache.get(key);
  if (!hit || hit.until < Date.now()) {
    hit = { until: Date.now() + 300000, value: build(pair, days, tvl) };
    cache.set(key, hit);
  }
  try {
    const data = await hit.value;
    if (tvl && data.points.some((p) => p.tvl === null))
      hit.until = Math.min(hit.until, Date.now() + 30000);
    return Response.json(data, {
      headers: { "Cache-Control": "public, s-maxage=30" },
    });
  } catch {
    hit.until = Date.now() + 15000;
    return new Response(null, { status: 503 });
  }
}
