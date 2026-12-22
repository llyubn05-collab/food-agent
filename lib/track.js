// GA4에 행동을 기록한다. 실제 사이트가 아니거나 기록을 끈 브라우저에서는 아무 일도 하지 않는다 (components/Analytics.js)
// 보내지 않는 것: 입력한 문장, 좌표, 내 코드, 메모, 금액, 별명, 초대 링크 번호
//
// 이벤트 설계
//   view_tab         탭 열기            tab
//   view_new         새로 오픈 누름
//   ask_ai           추천받기 누름      input(typed 직접 입력 / example 예시), location(station 역 / gps 내 위치), again(같은 말로 다시 골랐는지)
//   view_picks       추천 결과가 나옴   pick_count, source(data 우리 데이터 / ratings 이용자 평가 / google 구글 후기·웹), wait_seconds
//   open_source      구글 출처 누름
//   ai_error         추천 실패          reason(limit 횟수 초과 / error)
//   open_map         지도 누름          from(ai / list / party / saved)
//   open_blog        블로그 누름        from
//   search_name      가게 이름 찾기     (찾은 말은 보내지 않는다)
//   add_shop         담기 누름          from, shop_count(담은 뒤 몇 곳인지)
//   rate_shop        가게 기록          verdict(1 또가자 / 0 쏘쏘 / -1 별로 / none), detail(점수도 남겼는지)
//   add_many         여러 곳 넣기       shop_count
//   set_prefs        취향 저장          food_count
//   create_party     초대 링크 만듦     shop_count
//   vote_party       투표함
const OFF = "matjip_no_track";

export function trackingOff() {
  try { return localStorage.getItem(OFF) === "1"; } catch { return false; }
}
export function setTrackingOff(off) {
  try { off ? localStorage.setItem(OFF, "1") : localStorage.removeItem(OFF); } catch { /* 저장이 막히면 바꿀 수 없다 */ }
}

export function track(name, params = {}) {
  if (typeof window !== "undefined" && window.gtag) window.gtag("event", name, params);
}

// 초대 링크의 번호는 비밀번호와 같으니 주소에서 지운다. ?뒤의 값도 utm_ 으로 시작하는 유입 경로만 남긴다
export function safeUrl(url) {
  if (!url) return "";
  const u = new URL(url);
  if (u.origin !== location.origin) return u.origin + u.pathname;
  const utm = [...u.searchParams].filter(([k]) => k.startsWith("utm_"));
  const query = new URLSearchParams(utm).toString();
  return u.origin + u.pathname.replace(/^\/party\/.+/, "/party/invite") + (query ? `?${query}` : "");
}
