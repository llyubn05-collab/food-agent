// 네이버 블로그 검색 (NAVER API HUB). 키는 서버에만 있고, 결과는 저장하지 않으며 AI에도 보내지 않는다
// 환경변수 NAVER_CLIENT_ID, NAVER_CLIENT_SECRET이 없으면 화면은 네이버 링크만 보여 준다
import { supabase } from "../../../lib/supabase";
import { shopQuery } from "../../../lib/links";

export async function GET(req) {
  const id = Number(new URL(req.url).searchParams.get("id"));
  const { NAVER_CLIENT_ID: key, NAVER_CLIENT_SECRET: secret } = process.env;
  if (!key || !secret) return Response.json({ error: "네이버 키가 없어요" });
  if (!Number.isInteger(id)) return Response.json({ error: "가게 번호가 필요해요" }, { status: 400 });

  // 아무 검색어나 받지 않고 우리 DB에 있는 가게만 찾는다 (남이 키를 마음대로 쓰지 못하게)
  const { data: shop } = await supabase.from("restaurants").select("name,road_address,lat,lon").eq("id", id).maybeSingle();
  if (!shop) return Response.json({ error: "없는 가게예요" }, { status: 404 });

  try {
    const res = await fetch(
      `https://naverapihub.apigw.ntruss.com/search/v1/blog?display=3&query=${encodeURIComponent(shopQuery(shop))}`,
      { headers: { "X-NCP-APIGW-API-KEY-ID": key, "X-NCP-APIGW-API-KEY": secret }, cache: "no-store", signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) {
      console.log("네이버 블로그 검색 실패:", res.status, (await res.text()).slice(0, 300));
      return Response.json({ error: `네이버 응답 ${res.status}` }, { status: 502 });
    }
    const { items } = await res.json();
    return Response.json({ items });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 502 });
  }
}
