// 가게 하나의 네이버 등록 이름과 이미지 검색 결과. 이름으로 찾은 사진이라 다른 가게 사진이 섞일 수 있다
import { supabase } from "../../../lib/supabase";
import { shopQuery } from "../../../lib/links";
import { findShop, hasNaver, matchShop, naverSearch } from "../../../lib/naver";

export async function GET(req) {
  if (!hasNaver()) return Response.json({ error: "네이버 키가 없어요" });
  const shop = await findShop(supabase, new URL(req.url).searchParams.get("id"));
  if (!shop) return Response.json({ error: "없는 가게예요" }, { status: 404 });
  try {
    // 신고된 이름보다 네이버에 등록된 이름으로 찾아야 다른 가게 사진이 덜 섞인다
    const hit = await matchShop(shop).catch(() => undefined); // undefined 확인 못 함 / null 네이버에 없음
    const query = shopQuery({ ...shop, name: hit?.title ?? shop.name });
    const { items } = await naverSearch("image", { display: 6, query });
    return Response.json({ query, name: hit?.title, category: hit?.category, missing: hit === null, items: items.map(({ title, link, thumbnail }) => ({ title, link, thumbnail })) });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
