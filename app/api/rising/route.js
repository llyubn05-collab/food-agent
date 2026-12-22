// 최근 검색량이 늘어난 가게: 역 주변 가게 이름의 네이버 검색량(데이터랩 검색어 트렌드)을 최근 7일과 그 앞 28일로 비교한다
// 데이터랩은 한 번에 5개까지, 가장 큰 값을 100으로 둔 비율만 준다. 가게마다 자기 자신의 과거와만 비교하므로 비율이어도 된다
import { supabase } from "../../../lib/supabase";
import { isChain } from "../../../lib/chains";
import { isGhost } from "../../../lib/ghost";
import { kindOf } from "../../../lib/kinds";
import { shopName } from "../../../lib/links";
import { hasNaver, naverTrend } from "../../../lib/naver";
import { PLACES } from "../../../lib/places";

export const dynamic = "force-dynamic";
const MAX_SHOPS = 100;
const COMMON = new Set(["이상적인"]); // 가게 이름이지만 보통 다른 뜻으로 찾는 말
const DAY = 86400000;
const ymd = (t) => new Date(t).toISOString().slice(0, 10);
const average = (list) => list.reduce((s, x) => s + x, 0) / list.length;

export async function GET(req) {
  const place = PLACES.find((p) => p.name === new URL(req.url).searchParams.get("place"));
  if (!hasNaver() || !place) return Response.json({ items: [] });
  const { data } = await supabase.rpc("nearby_restaurants", { my_lat: place.lat, my_lon: place.lon, radius_m: 700, max_rows: 1000 });
  // 이름이 짧거나 흔하면 다른 뜻의 검색이 섞인다. 네 글자 이상이고 지점이 아닌 곳만 본다
  const shops = (data ?? []).filter((r) => !isGhost(r) && !isChain(r) && !/점\)?$/.test(r.name) && kindOf(r) !== "bar")
    .map((r) => ({ ...r, word: shopName(r.name) })).filter((r) => /^[가-힣0-9 ]{4,}$/.test(r.word)).filter((r) => !COMMON.has(r.word)).slice(0, MAX_SHOPS);
  const today = Date.now() + 9 * 3600000; // 한국 날짜
  const groups = [];
  for (let i = 0; i < shops.length; i += 5) groups.push(shops.slice(i, i + 5));
  const answers = await Promise.allSettled(groups.map((g) => naverTrend({
    startDate: ymd(today - 35 * DAY), endDate: ymd(today - DAY), timeUnit: "date",
    keywordGroups: g.map((r) => ({ groupName: String(r.id), keywords: [r.word] })),
  })));
  const rows = answers.flatMap((a) => a.value?.results ?? []).map(({ title, data }) => {
    // 검색이 없던 날은 빠져서 오므로 0으로 채운다
    const ratio = new Map(data.map((d) => [d.period, d.ratio]));
    const days = Array.from({ length: 35 }, (_, i) => ratio.get(ymd(today - (35 - i) * DAY)) ?? 0);
    const [before, now] = [average(days.slice(0, 28)), average(days.slice(28))];
    return { id: Number(title), active: data.length, times: before ? now / before : 0 };
  });
  const byId = new Map(shops.map((r) => [r.id, r]));
  // 검색이 거의 매일 있는 가게 중 1.2배 넘게 늘어난 곳만. 하루 이틀 튄 것은 뺀다
  const items = rows.filter((x) => x.active >= 28 && x.times >= 1.2).sort((a, b) => b.times - a.times).slice(0, 8)
    .map((x) => { const r = byId.get(x.id); return { id: r.id, name: r.word, category: r.category_sub || r.category, up: Math.round((x.times - 1) * 100) }; });
  const failed = answers.filter((a) => a.status === "rejected").length;
  const stats = { shops: shops.length, answered: rows.length, active: rows.filter((x) => x.active >= 28).length, failed };
  return Response.json({ items, stats }, { headers: failed ? {} : { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=3600" } });
}
