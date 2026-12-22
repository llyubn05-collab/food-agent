// 네이버에서 가게를 찾는 검색어 만들기
// 지도: 가게 이름만 (shopName) / 블로그: 다른 지역 글이 섞이지 않게 "가게 이름 + 가까운 역" (shopQuery)
const STATIONS = [
  ["서울대입구역", 37.4812, 126.9527], ["낙성대역", 37.4769, 126.9636], ["봉천역", 37.4825, 126.9417],
  ["신림역", 37.4842, 126.9297], ["사당역", 37.4765, 126.9816], ["신대방역", 37.4875, 126.9131],
  ["구로디지털단지역", 37.4852, 126.9015],
];
const NEAR_M = 1000; // 이보다 멀면 역 대신 동 이름을 붙인다

function nearestStation(lat, lon) {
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

export function shopQuery(r) {
  const short = shopName(r.name);
  if (/서울대|낙성대|봉천|신림|사당|신대방|샤로수길|관악/.test(short)) return short; // 이미 지역 이름이 있으면 그대로
  const area = nearestStation(r.lat, r.lon) ?? r.road_address?.match(/봉천동|신림동|남현동/)?.[0] ?? "관악구";
  return `${short} ${area}`;
}

// 층·호수·동을 뺀 도로명주소: 가게가 검색되지 않아도 건물 위치는 열 수 있다
export const cleanAddress = (address) =>
  address?.match(/^서울특별시 관악구 \S+?(?:로|길)\S* (?:지하 )?\d+(?:-\d+)?/)?.[0] ?? null;

export const naverMap = (q) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`;

// 가게 이름으로 검색하되 지도의 중심을 그 가게 좌표로 맞춘다 (같은 이름의 먼 가게보다 가까운 곳이 먼저 나오게)
// c=경도,위도,확대 정도 형식은 공식 문서에 없어서 네이버가 바꾸면 이름 검색만 동작할 수 있다
export const naverShop = (r) =>
  naverMap(shopName(r.name)) + (r.lat != null && r.lon != null ? `?c=${r.lon.toFixed(6)},${r.lat.toFixed(6)},17,0,0,0,dh` : "");

export const naverBlog = (q) => `https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(q)}`;
