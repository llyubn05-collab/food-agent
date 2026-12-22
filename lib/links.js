// 네이버에서 가게를 찾는 검색어 만들기
// 지도: 가게 이름만 (shopName) / 블로그: 다른 지역 글이 섞이지 않게 "가게 이름 + 가까운 역" (shopQuery)
const STATIONS = [
  ["서울대입구역", 37.4812, 126.9527], ["낙성대역", 37.4769, 126.9636], ["봉천역", 37.4825, 126.9417],
  ["신림역", 37.4842, 126.9297], ["사당역", 37.4765, 126.9816], ["신대방역", 37.4875, 126.9131],
  ["구로디지털단지역", 37.4852, 126.9015],
];
const NEAR_M = 1000; // 이보다 멀면 역 대신 동 이름을 붙인다

export function nearestStation(lat, lon) {
  if (lat == null || lon == null) return null;
  const [name, m] = STATIONS
    .map(([n, a, b]) => [n, Math.hypot((lat - a) * 111000, (lon - b) * 88000)]) // 좁은 지역이라 평면 거리로 충분
    .sort((x, y) => x[1] - y[1])[0];
  return m <= NEAR_M ? name : null;
}

export function shopName(name) {
  const clean = name.replace(/\(주\)|㈜/g, "");
  const outside = clean.replace(/[(（][^)）]*[)）]/g, " ").replace(/\s+/g, " ").trim();
  const inside = clean.match(/[(（]([^)）]*)[)）]/)?.[1]?.trim() ?? "";
  const korean = /[가-힣]/;
  if (inside.endsWith("점")) return `${outside} ${inside}`.trim(); // 땅땅치킨 (봉천점)
  if (!korean.test(outside) && korean.test(inside)) return inside; // China 唐(차이나당) → 차이나당
  return outside || name; // 라밥(LABAB) 서울대입구역점 → 라밥 서울대입구역점
}

// 동네 이름과 지점 이름을 뺀 상호: 샤로수길 상무초밥 서울대점 → 상무초밥
// 신고한 이름과 네이버에 등록한 이름은 앞뒤에 붙인 동네 이름이 다를 때가 많다. 남는 글자가 짧으면(낙성대 우동 → 우동) 빼지 않는다
const PLACE_WORD = /^(주식회사|서울|서울대|서울대입구|낙성대|봉천|신림|사당|신대방|보라매|난곡|관악)(역|동|구)?$|^샤로수길$/;
export function brandName(name) {
  const words = shopName(name).split(" ");
  while (words.length > 1 && PLACE_WORD.test(words[0])) words.shift();
  if (words.length > 1 && /.점$/.test(words.at(-1))) words.pop();
  const brand = words.join(" ");
  return brand.replace(/[^0-9a-z가-힣]/gi, "").length >= 3 ? brand : shopName(name);
}

export function shopQuery(r) {
  const short = shopName(r.name);
  if (/서울대|낙성대|봉천|신림|사당|신대방|샤로수길|관악/.test(short)) return short; // 이미 지역 이름이 있으면 그대로
  const area = nearestStation(r.lat, r.lon) ?? r.road_address?.match(/봉천동|신림동|남현동/)?.[0] ?? "관악구";
  return `${short} ${area}`;
}

// 도로명과 건물 번호만 뽑는다: "서울특별시 관악구 관악로14길 22, 1층" → "관악로14길 22"
export const road = (address) => address?.match(/(\S+(?:로|길))\s+(?:지하\s*)?(\d+(?:-\d+)?)/)?.slice(1, 3).join(" ") ?? null;
export const sameRoad = (a, b) => road(a) != null && road(a) === road(b) && /관악구/.test(a);

// 네이버지도는 주소에 든 &, /, ?, #, %, + 에서 검색어를 자른다 (왕돈까스&왕냉면 → 왕돈까스). 그래서 빈칸으로 바꾼다
export const naverMap = (q) => `https://map.naver.com/p/search/${encodeURIComponent(q.replace(/[&/?#%+\\]/g, " ").replace(/\s+/g, " ").trim())}`;
export const mapLink = (r) => `/go/${r.id}`; // 우리 서버가 네이버에 등록된 이름을 확인하고 네이버지도로 보낸다
export const naverBlog = (q) => `https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(q)}`;
export const naverImage = (q) => `https://search.naver.com/search.naver?ssc=tab.image.all&where=image&query=${encodeURIComponent(q)}`;
