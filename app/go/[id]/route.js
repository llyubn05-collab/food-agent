// 지도 버튼: 네이버에 등록된 이름을 확인한 뒤 그 이름으로 네이버지도를 연다
// 신고된 이름과 네이버의 이름이 다르거나 같은 이름이 여러 곳이면 이름만으로는 못 찾기 때문이다
import { supabase } from "../../../lib/supabase";
import { naverMap, shopName, shopQuery } from "../../../lib/links";
import { findShop, hasNaver, matchShop, naverSearch } from "../../../lib/naver";

export async function GET(req, { params }) {
  const shop = await findShop(supabase, (await params).id);
  if (!shop) return new Response("없는 가게예요", { status: 404 });
  let word = shopName(shop.name); // 네이버에서 못 찾으면 우리 이름으로 연다
  const seen = [];
  let found = "no"; // 확인용: yes 찾음 / no 못 찾음 / error 네이버가 답하지 않음
  if (hasNaver()) {
    try {
      const hit = await matchShop(shop, seen);
      if (hit) { word = hit.word; found = "yes"; }
      else word = shop.road_address?.match(/관악구 \S+ [\d-]+/)?.[0] ?? word; // 네이버에 없는 가게는 주소로 위치를 보여 준다
    } catch { found = "error"; }
  }
  if (req.nextUrl?.searchParams.has("why")) {
    const { items = [] } = await naverSearch("image", { display: 100, query: shopQuery(shop) }).catch(() => ({}));
    return Response.json({ name: shop.name, road: shop.road_address, found, word, seen, images: items.map((x) => `${x.link} ${x.sizewidth}x${x.sizeheight} ${x.title}`) });
  }
  return new Response(null, { status: 302, headers: { Location: naverMap(word), "Cache-Control": "no-store", "X-Naver-Match": found } });
}
