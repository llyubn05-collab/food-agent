import { road, sameRoad, shopName, shopQuery } from "./links";

// NAVER API HUB 호출 (서버에서만). 키는 화면으로 나가지 않는다. 검색 결과는 저장하지 않고 AI에도 보내지 않는다
const HOST = "https://naverapihub.apigw.ntruss.com";
export const hasNaver = () => Boolean(process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET);

async function call(path, options = {}, again = true) {
  const res = await fetch(HOST + path, {
    cache: "no-store", signal: AbortSignal.timeout(5000), ...options,
    headers: { "X-NCP-APIGW-API-KEY-ID": process.env.NAVER_CLIENT_ID, "X-NCP-APIGW-API-KEY": process.env.NAVER_CLIENT_SECRET, ...options.headers },
  });
  if (!res.ok) {
    if (again && (res.status === 429 || res.status >= 500)) { // 한꺼번에 몰리면 잠깐 막힌다. 조금 쉬고 한 번만 다시 묻는다
      await new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 600));
      return call(path, options, false);
    }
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
  const all = [];
  // 지점 이름이 신고된 것과 다른 곳은 상호와 주소나 동네로 찾는다 (컴포즈커피 난곡사거리점 → 컴포즈커피 난곡우체국사거리점)
  const brand = name.split(" ")[0];
  const branch = name.split(" ").pop().match(/^([가-힣]{2})[가-힣]*점$/)?.[1]; // 난곡사거리점 → 난곡
  const spots = [road(shop.road_address), branch, shop.road_address?.match(/봉천동|신림동|남현동/)?.[0]];
  const byBrand = letters(brand).length >= 2 ? spots.filter(Boolean).map((x) => `${brand} ${x}`) : [];
  for (const query of new Set([name, shopQuery(shop), `관악구 ${name}`, ...byBrand])) {
    const { items } = await naverSearch("local", { display: 5, query });
    all.push(...items);
    const away = (x) => Math.hypot((x.mapy / 1e7 - shop.lat) * 111000, (x.mapx / 1e7 - shop.lon) * 88000);
    seen?.push(query, ...items.map((x) => `${plain(x.title)} @ ${x.roadAddress} ${Math.round(away(x))}m`));
    const ok = items.filter((x) => (byBrand.includes(query) ? letters(plain(x.title)).startsWith(letters(brand)) : alike(name, plain(x.title))));
    const hit = ok.find((x) => sameRoad(x.roadAddress, shop.road_address)) ?? ok.find((x) => away(x) < 80);
    if (!hit) continue;
    const title = plain(hit.title);
    // 같은 이름이 여러 곳이면 주소가 맞았던 검색어로, 아니면 네이버에 등록된 이름으로 지도를 연다
    // 이름이 똑같은 다른 가게가 있으면 사진이 어느 집 것인지 알 수 없다
    const twin = !AREA.test(title) && all.some((x) => letters(plain(x.title)) === letters(title) && !sameRoad(x.roadAddress, hit.roadAddress) && x.roadAddress !== hit.roadAddress);
    return { title, twin, category: hit.category?.split(">").pop() ?? "", path: hit.category ?? "", word: items.filter((x) => plain(x.title) === title).length > 1 ? query : title };
  }
  // 지역 검색에는 안 나오지만 사장님이 네이버에 올린 사진이 있으면 등록된 가게다 (고시고시 → 고시고시 서울대입구역본점)
  const { items } = await naverSearch("image", { display: 50, query: shopQuery(shop) });
  const own = items.find((x) => isOwn(x) && letters(plain(x.title)).startsWith(letters(name)) && AREA.test(x.title));
  if (!own || letters(name).length < 2) return null;
  const title = plain(own.title);
  // 등록된 이름을 알았으니 업종도 다시 찾아본다. 없으면 업종은 비워 둔다
  const again = await naverSearch("local", { display: 5, query: title }).catch(() => null);
  const same = again?.items.find((x) => letters(plain(x.title)) === letters(title));
  return { title, category: same?.category?.split(">").pop() ?? "", path: same?.category ?? "", word: title };
}

// 사장님이 네이버 플레이스와 예약에 올린 사진이 있는 곳. 이 사진은 제목이 가게의 등록 이름이다
const isOwn = (x) => /^https?:\/\/(ldb-phinf|naverbooking-phinf)\.pstatic\.net\//.test(x.link);
const AREA = /서울대|낙성대|봉천|신림|사당|신대방|샤로수|관악|보라매|남현|난곡/;

// 사장님이 네이버에 올린 그 가게 사진만 최대 3장 고른다. 없으면 빈 목록이고 화면에는 기본 그림이 나온다
// 블로그나 다른 사이트의 사진은 제목에 가게 이름이 있어도 다른 곳 사진일 수 있어서 쓰지 않는다 (코이 → 코이파티룸)
export async function shopPhotos(shop, hit) {
  if (hit.twin) return [];
  const { items } = await naverSearch("image", { display: 50, query: shopQuery({ ...shop, name: hit.title }) });
  const name = letters(hit.title);
  return items.filter((x) => isOwn(x) && letters(plain(x.title)) === name).slice(0, 3)
    .map(({ title, link, thumbnail }) => ({ title: plain(title), link, thumbnail }));
}

// 아무 검색어나 받지 않고 우리 DB에 있는 가게만 찾는다 (남이 키를 마음대로 쓰지 못하게)
export async function findShop(supabase, id) {
  if (!/^\d+$/.test(id ?? "")) return null;
  const { data } = await supabase.from("restaurants").select("id,name,road_address,lat,lon").eq("id", Number(id)).maybeSingle();
  return data;
}
