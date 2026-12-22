// 지도 버튼: 네이버에 등록된 이름을 확인한 뒤 그 이름으로 네이버지도를 연다
// 신고된 이름과 네이버의 이름이 다르거나 같은 이름이 여러 곳이면 이름만으로는 못 찾기 때문이다
import { supabase } from "../../../lib/supabase";
import { naverMap, sameRoad, shopName, shopQuery } from "../../../lib/links";
import { findShop, hasNaver, naverSearch } from "../../../lib/naver";

const plain = (s) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();

export async function GET(req, { params }) {
  const shop = await findShop(supabase, (await params).id);
  if (!shop) return new Response("없는 가게예요", { status: 404 });
  const name = shopName(shop.name);
  let word = name;
  let found = "no"; // 확인용: yes 주소까지 맞음 / no 못 찾음 / error 네이버가 답하지 않음
  if (hasNaver()) {
    // 도로명주소가 같은 결과가 나올 때까지 검색어를 조금씩 넓힌다
    for (const query of new Set([name, shopQuery(shop), `관악구 ${name}`])) {
      try {
        const { items } = await naverSearch("local", { display: 5, query });
        const hit = items.find((x) => sameRoad(x.roadAddress, shop.road_address));
        if (!hit) continue;
        const title = plain(hit.title);
        // 같은 이름이 여러 곳이면 주소가 맞았던 검색어를, 아니면 네이버에 등록된 이름을 쓴다
        word = items.filter((x) => plain(x.title) === title).length > 1 ? query : title;
        found = "yes";
        break;
      } catch { found = "error"; break; } // 네이버가 답하지 않으면 우리 이름으로 연다
    }
  }
  return new Response(null, { status: 302, headers: { Location: naverMap(word), "Cache-Control": "no-store", "X-Naver-Match": found } });
}
