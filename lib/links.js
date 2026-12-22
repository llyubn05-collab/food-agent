// 네이버에서 가게를 찾는 검색어 만들기: "가게 이름 + 동"
// 주소 전체를 넣으면 검색이 안 되고, 이름만 넣으면 다른 동네의 같은 이름 가게가 나온다
export function shopQuery(name, address) {
  const outside = name.replace(/\(주\)|㈜/g, "").replace(/[(（][^)）]*[)）]/g, " ").replace(/\s+/g, " ").trim();
  const inside = name.replace(/\(주\)|㈜/g, "").match(/[(（]([^)）]*)[)）]/)?.[1]?.trim();
  // 라밥(LABAB) 서울대입구역점 → 라밥 서울대입구역점 / China 唐(차이나당) → 차이나당
  const korean = /[가-힣]/;
  const short = korean.test(outside) || !korean.test(inside ?? "") ? outside || name : inside;
  const dong = address?.match(/봉천동|신림동|남현동/)?.[0] ?? "관악구";
  return `${short} ${dong}`;
}

export const naverMap = (q) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
export const naverBlog = (q) => `https://search.naver.com/search.naver?ssc=tab.blog.all&query=${encodeURIComponent(q)}`;
