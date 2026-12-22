// 가게 하나의 네이버 블로그 검색 결과
import { supabase } from "../../../lib/supabase";
import { shopQuery } from "../../../lib/links";
import { findShop, hasNaver, matchShop, naverSearch } from "../../../lib/naver";

export async function GET(req) {
  const params = new URL(req.url).searchParams;
  if (!hasNaver()) return Response.json({ error: "네이버 키가 없어요" });
  const shop = await findShop(supabase, params.get("id"));
  if (!shop) return Response.json({ error: "없는 가게예요" }, { status: 404 });
  try {
    const hit = await matchShop(shop).catch(() => null);
    const { items } = await naverSearch("blog", { display: 10, sort: params.get("sort") === "date" ? "date" : "sim", query: shopQuery({ ...shop, name: hit?.title ?? shop.name }) });
    return Response.json({ items });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
