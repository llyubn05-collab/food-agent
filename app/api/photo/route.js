// 가게 하나의 네이버 이미지 검색 결과. 이름으로 찾은 사진이라 다른 가게 사진이 섞일 수 있다
import { supabase } from "../../../lib/supabase";
import { shopQuery } from "../../../lib/links";
import { findShop, hasNaver, naverSearch } from "../../../lib/naver";

export async function GET(req) {
  if (!hasNaver()) return Response.json({ error: "네이버 키가 없어요" });
  const shop = await findShop(supabase, new URL(req.url).searchParams.get("id"));
  if (!shop) return Response.json({ error: "없는 가게예요" }, { status: 404 });
  try {
    const { items } = await naverSearch("image", { display: 6, query: shopQuery(shop) });
    return Response.json({ items: items.map(({ title, link, thumbnail }) => ({ title, link, thumbnail })) });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
