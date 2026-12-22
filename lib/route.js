// 질문을 어디서 풀지 정한다. 가격, 음식 종류, 거리처럼 우리 데이터로 알 수 있으면 false
// 분위기, 서비스, 주차처럼 다녀온 사람만 아는 것이면 true
import { FOODS } from "./kinds";

const ONLY_VISITORS_KNOW = /분위기|데이트|소개팅|기념일|생일|조용|아늑|감성|예쁜|예쁘|인스타|야경|뷰|창가|넓은|넓고|룸|단체석|친절|서비스|주차|웨이팅|줄 안|콘센트|와이파이|카공|공부하기|리뷰|후기|유명한|인기|맛있는|맛집|양 많|양이 많/;
const SPECIAL = /부모님|가족|외국인|연인|커플|여자친구|남자친구|여친|남친|특별한|색다른|이색|느낌|스타일|모임|회식|파티/;
// 우리 데이터로 풀 수 있는 말이 하나도 없으면 AI가 찾아보게 한다
const WE_KNOW = /밥|식사|점심|저녁|아침|야식|카페|커피|디저트|빵|술|맥주|소주|안주|와인|국물|국밥|탕|찌개|해장|뜨끈|시원|매운|매콤|면|고기|회|초밥|해산물|혼자|1인|원|가성비|저렴|싼|싸게|착한|가까운|거리|미터|\dm|아무|배고|추천|뭐 먹/;
const ourFood = (text) => Object.entries(FOODS).some(([name, words]) => text.includes(name) || words.test(text));
export const needsReviews = (text) => ONLY_VISITORS_KNOW.test(text) || SPECIAL.test(text) || !(WE_KNOW.test(text) || ourFood(text));

// 우리 이용자가 점수로 남기는 항목. 질문이 이 항목만으로 풀리면 이름을 돌려주고, 주차처럼 점수가 없는 것이 섞이면 null
const SCORED = {
  mood: ["분위기", /분위기|데이트|소개팅|기념일|생일|조용|아늑|감성|예쁜|예쁘/g],
  service: ["서비스", /친절|서비스/g],
  taste: ["맛", /맛있는|맛집/g],
};
export function scoredTopics(text) {
  const topics = Object.entries(SCORED).filter(([, [, words]]) => text.match(words)).map(([key, [name]]) => ({ key, name }));
  const rest = Object.values(SCORED).reduce((t, [, words]) => t.replace(words, ""), text);
  return topics.length && !ONLY_VISITORS_KNOW.test(rest) && !SPECIAL.test(rest) ? topics : null;
}

// 말에 종류가 분명히 드러나면 AI의 판단보다 먼저 쓴다. 두 가지가 섞였거나 없으면 AI가 정한다
export function kindFromWords(text) {
  const t = text.replace(/술\s*(말고|없이|빼고|안)/g, "");
  const cafe = /카페|커피|디저트|케이크|카공|빵/.test(t);
  const meal = /밥|식사|점심|저녁|아침|국물|한 끼|고기|면 /.test(t);
  const bar = /술|맥주|소주|안주|와인|2차/.test(t);
  if (cafe + meal + bar !== 1) return null;
  return cafe ? "cafe" : meal ? "meal" : "bar";
}

// 카페는 고른 취향(조용함, 커피 맛 등)이 모두 다녀온 사람만 아는 것이라, 취향을 골라 둔 사람이 카페를 물으면 찾아본다
export const wantsSearch = (text, prefs) => needsReviews(text) || (kindFromWords(text) === "cafe" && prefs?.cafes?.length > 0);
