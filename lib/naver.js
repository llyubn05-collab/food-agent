import { createHmac, timingSafeEqual } from "node:crypto";
import { brandName, nearestStation, road, sameRoad, shopName, shopQuery } from "./links";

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
  // 지점이나 동네 이름이 신고된 것과 다른 곳은 상호에 도로명주소나 가까운 역을 붙여 찾는다
  const brand = brandName(shop.name).split(" ")[0];
  const byRoad = letters(brand).length >= 2 && road(shop.road_address) ? [`${brand} ${road(shop.road_address)}`, `${brand} ${nearestStation(shop.lat, shop.lon) ?? "관악구"}`] : [];
  for (const query of new Set([name, shopQuery(shop), `관악구 ${name}`, ...byRoad])) {
    const { items } = await naverSearch("local", { display: 5, query });
    all.push(...items);
    const away = (x) => Math.hypot((x.mapy / 1e7 - shop.lat) * 111000, (x.mapx / 1e7 - shop.lon) * 88000);
    seen?.push(query, ...items.map((x) => `${plain(x.title)} @ ${x.roadAddress} ${Math.round(away(x))}m`));
    const ok = items.filter((x) => (byRoad.includes(query) ? (letters(brand).length >= 3 ? letters(plain(x.title)).includes(letters(brand)) : letters(plain(x.title)).startsWith(letters(brand))) : alike(name, plain(x.title))));
    const hit = ok.find((x) => sameRoad(x.roadAddress, shop.road_address)) ?? ok.find((x) => away(x) < 80);
    if (!hit) continue;
    const title = plain(hit.title);
    // 같은 이름이 여러 곳이면 주소가 맞았던 검색어로, 아니면 네이버에 등록된 이름으로 지도를 연다
    // 이름이 똑같은 다른 가게가 있으면 사진이 어느 집 것인지 알 수 없다
    const same = all.filter((x) => letters(plain(x.title)) === letters(title) && !sameRoad(x.roadAddress, hit.roadAddress) && x.roadAddress !== hit.roadAddress);
    const near = same.some((x) => /관악구/.test(x.roadAddress)); // 같은 동네에 같은 이름이 또 있으면 블로그 사진도 가릴 수 없다
    const twin = !AREA.test(title) && same.length > 0;
    return { title, twin, near, category: hit.category?.split(">").pop() ?? "", path: hit.category ?? "", word: items.filter((x) => plain(x.title) === title).length > 1 ? query : title };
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

// 네이버 블로그와 클립에 올라온 사진
const isReview = (x) => /^https?:\/\/[\w-]*(postfiles|blogfiles|blogthumb|mblogthumb|post-phinf)[\w-]*\.(pstatic|naver)\.net\//.test(x.link) && !/\.gif/i.test(x.link);
const EAT = /맛집|카페|커피|이자카야|술집|메뉴|점심|저녁|식당|밥|초밥|라멘|디저트|빵|고기|안주|와인|데이트/;
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 제목에 가게 이름이 한 낱말로 나오고 동네 이름도 있는지 본다. 그래서 코이파티룸은 코이로 보지 않는다.
// 지점이 있는 곳은 지점 이름까지 맞아야 한다 (스타벅스 낙성대역점 사진을 다른 스타벅스에 쓰지 않는다)
function mentions(text, name) {
  const words = name.split(/\s+/).map(escape).join("\\s*");
  const found = new RegExp(`(^|[^가-힣a-z0-9])${words}(?=$|[^가-힣a-z0-9]|에서|서울대|샤로수|낙성대|봉천|신림|맛집|후기)`, "i").test(text);
  return found && AREA.test(text) && (letters(name).length >= 3 || EAT.test(text));
}

// 메뉴판이나 홍보 그림 대신 음식과 분위기 사진이 앞에 오게 점수를 준다. 사진 내용은 볼 수 없어서 모양과 파일 이름으로 짐작한다
// 0점: 그림 파일(PNG), 이름에 "메뉴"가 있는 것, A4 비율(1.41)이나 아주 길쭉한 것 / 1점: 세로 사진(메뉴판을 찍은 것이 섞여 있다) / 2점: 가로나 정사각형 사진
const POSTER = /_PNG\/|menu|메뉴|%B8%DE%B4%BA|%EB%A9%94%EB%89%B4/i;
function photoScore(x) {
  const [w, h] = [Number(x.sizewidth) || 1, Number(x.sizeheight) || 1];
  const ratio = Math.max(w, h) / Math.min(w, h);
  if (POSTER.test(x.link) || Math.abs(ratio - Math.SQRT2) < 0.02 || ratio > 1.95) return 0;
  return w >= h || /instagram/i.test(x.link) ? 2 : 1;
}
// 네이버는 물을 때마다 다른 순서로 준다. 볼 때마다 사진이 바뀌지 않게 점수가 같으면 최근에 올린 것부터 놓는다
const uploaded = (x) => `${photoScore(x)}${x.link.match(/\/(\d{8}_\d+\/\d+)/)?.[1] ?? "0"}`;

// 그 가게 사진을 최대 3장 고른다. 사장님이 네이버에 올린 것이 먼저고, 없으면 블로그와 클립 사진. 둘 다 없으면 빈 목록
export async function shopPhotos(shop, hit) {
  const near = shopQuery({ ...shop, name: hit.title });
  const queries = [...new Set([near, hit.title, `${near} 맛집`])].slice(0, 2);
  const name = letters(hit.title);
  const items = [];
  // 하루에 물을 수 있는 횟수가 정해져 있어서, 첫 검색에서 사장님 사진을 찾으면 두 번째는 묻지 않는다
  for (const query of queries) {
    const answer = await naverSearch("image", { display: 100, query });
    items.push(...answer.items.filter((x) => !items.some((y) => y.link === x.link)));
    if (!hit.twin && items.some((x) => isOwn(x) && letters(plain(x.title)) === name)) break;
  }
  const own = hit.twin ? [] : items.filter((x) => isOwn(x) && !/\.gif/i.test(x.link) && letters(plain(x.title)) === name).sort((a, b) => (uploaded(a) > uploaded(b) ? -1 : 1));
  const review = own.length || hit.near ? [] : items.filter((x) => isReview(x) && mentions(plain(x.title), hit.title));
  return [...own, ...review].slice(0, 3).map(({ title, link, thumbnail }) => ({ title: plain(title), link, thumbnail, review: !own.length }));
}

// 사진표: 화면이 나중에 사진을 달라고 할 때 가게를 다시 찾지 않도록, 찾은 결과에 서버 도장을 찍어 화면에 맡긴다
// 도장이 맞지 않으면 받지 않으므로 남이 아무 말이나 검색할 수 없다
const stamp = (text) => createHmac("sha256", process.env.NAVER_CLIENT_SECRET).update(text).digest("base64url");
export function photoTicket(id, { title, twin, near }) {
  const text = Buffer.from(JSON.stringify([id, title, Boolean(twin), Boolean(near)])).toString("base64url");
  return `${text}.${stamp(text)}`;
}
export function readTicket(ticket) {
  const [text, mark] = String(ticket ?? "").split(".");
  const [a, b] = [Buffer.from(mark ?? ""), Buffer.from(stamp(text))];
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const [id, title, twin, near] = JSON.parse(Buffer.from(text, "base64url").toString());
  return { id, title, twin, near };
}

// 아무 검색어나 받지 않고 우리 DB에 있는 가게만 찾는다 (남이 키를 마음대로 쓰지 못하게)
export async function findShop(supabase, id) {
  if (!/^\d+$/.test(id ?? "")) return null;
  const { data } = await supabase.from("restaurants").select("id,name,road_address,lat,lon").eq("id", Number(id)).maybeSingle();
  return data;
}
