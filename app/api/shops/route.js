// 가게 여러 곳(12곳까지)의 네이버 등록 이름과 업종. 저장하지 않고 화면에 보여 주기만 한다
// 답: { shops: { 번호: { name, category, path, ticket } } }. ticket은 /api/photos에서 사진을 받을 때 쓰는 표다. null은 네이버에 없는 가게, false는 음식점이 아닌 곳, 번호가 없으면 확인하지 못한 가게
import { supabase } from "../../../lib/supabase";
import { hasNaver, matchShop, photoTicket } from "../../../lib/naver";
import { isFoodPath } from "../../../lib/ghost";

export async function GET(req) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter((x) => /^\d{1,7}$/.test(x)).slice(0, 12).map(Number);
  if (!ids.length || !hasNaver()) return Response.json({ shops: {} });
  const { data } = await supabase.from("restaurants").select("id,name,road_address,lat,lon").in("id", ids);
  const shops = {};
  await Promise.all((data ?? []).map(async (shop) => {
    try {
      const hit = await matchShop(shop);
      shops[shop.id] = hit && isFoodPath(hit.path) ? { name: hit.title, category: hit.category, path: hit.path, ticket: photoTicket(shop.id, hit) } : hit && false;
    } catch { /* 네이버가 답하지 않으면 우리 정보로 보여 준다 */ }
  }));
  return Response.json({ shops });
}
