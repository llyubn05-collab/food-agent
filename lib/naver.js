import { sameRoad, shopName, shopQuery } from "./links";

// NAVER API HUB 호출 (서버에서만). 키는 화면으로 나가지 않는다. 검색 결과는 저장하지 않고 AI에도 보내지 않는다
const HOST = "https://naverapihub.apigw.ntruss.com";
export const hasNaver = () => Boolean(process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET);

async function call(path, options = {}) {
  const res = await fetch(HOST + path, {
    cache: "no-store", signal: AbortSignal.timeout(5000), ...options,
    headers: { "X-NCP-APIGW-API-KEY-ID": process.env.NAVER_CLIENT_ID, "X-NCP-APIGW-API-KEY": process.env.NAVER_CLIENT_SECRET, ...options.headers },
  });
  if (!res.ok) {
    console.log("네이버 API 실패:", path.split("?")[0], res.status, (await res.text()).slice(0, 300));
    throw new Error(`네이버 응답 ${res.status}`);
  }
  return res.json();
}

// kind: blog(블로그) / image(이미지) / local(지역)
export const naverSearch = (kind, params) => call(`/search/v1/${kind}?${new URLSearchParams(params)}`);
export const naverTrend = (body) => call("/search-trend/v1/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const plain = (s) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim();
const letters = (s) => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
// 두 이름에 이어진 두 글자가 하나라도 같으면 비슷하다고 본다. 우리 이름이 영어뿐이면 비교할 수 없으니 통과시킨다
function alike(a, b) {
  const [x, y] = [letters(a), letters(b)];
  if (!/[가-힣]/.test(x)) return true;
  if (x.length === 1) return y.startsWith(x); // 썬 → 썬호프
  return [...x].some((_, i) => i + 2 <= x.length && y.includes(x.slice(i, i + 2)));
}

// 네이버에 등록된 가게를 찾는다: 이름이 비슷하고, 도로명주소가 같거나 좌표가 80m 안인 곳. 없으면 null
// 돌려준 이름은 화면에 보여 주고 지도와 사진을 찾는 데만 쓴다 (저장하지 않는다)
export async function matchShop(shop, seen) { // seen 배열을 주면 네이버가 돌려준 결과를 담는다 (못 찾는 까닭을 볼 때)
  const name = shopName(shop.name);
  for (const query of new Set([name, shopQuery(shop), `관악구 ${name}`])) {
    const { items } = await naverSearch("local", { display: 5, query });
    const away = (x) => Math.hypot((x.mapy / 1e7 - shop.lat) * 111000, (x.mapx / 1e7 - shop.lon) * 88000);
    seen?.push(query, ...items.map((x) => `${plain(x.title)} @ ${x.roadAddress} ${Math.round(away(x))}m`));
    const ok = items.filter((x) => alike(name, plain(x.title)));
    const hit = ok.find((x) => sameRoad(x.roadAddress, shop.road_address)) ?? ok.find((x) => away(x) < 80);
    if (!hit) continue;
    const title = plain(hit.title);
    // 같은 이름이 여러 곳이면 주소가 맞았던 검색어로, 아니면 네이버에 등록된 이름으로 지도를 연다
    return { title, category: hit.category?.split(">").pop() ?? "", word: items.filter((x) => plain(x.title) === title).length > 1 ? query : title };
  }
  return null;
}

// 아무 검색어나 받지 않고 우리 DB에 있는 가게만 찾는다 (남이 키를 마음대로 쓰지 못하게)
export async function findShop(supabase, id) {
  if (!/^\d+$/.test(id ?? "")) return null;
  const { data } = await supabase.from("restaurants").select("id,name,road_address,lat,lon").eq("id", Number(id)).maybeSingle();
  return data;
}
