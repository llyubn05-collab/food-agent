// 질문을 어디서 풀지 정한다. 가격, 음식 종류, 거리처럼 우리 데이터로 알 수 있으면 false
// 분위기, 서비스, 주차처럼 다녀온 사람만 아는 것이면 true
const ONLY_VISITORS_KNOW = /분위기|데이트|소개팅|기념일|생일|조용|아늑|감성|예쁜|예쁘|인스타|야경|뷰|창가|넓은|넓고|룸|단체석|친절|서비스|주차|웨이팅|줄 안|콘센트|와이파이|카공|공부하기|리뷰|후기|유명한|인기|맛있는|맛집|양 많|양이 많/;
export const needsReviews = (text) => ONLY_VISITORS_KNOW.test(text);

// 우리 이용자가 점수로 남기는 항목. 질문이 이 항목만으로 풀리면 이름을 돌려주고, 주차처럼 점수가 없는 것이 섞이면 null
const SCORED = {
  mood: ["분위기", /분위기|데이트|소개팅|기념일|생일|조용|아늑|감성|예쁜|예쁘/g],
  service: ["서비스", /친절|서비스/g],
  taste: ["맛", /맛있는|맛집/g],
};
export function scoredTopics(text) {
  const topics = Object.entries(SCORED).filter(([, [, words]]) => text.match(words)).map(([key, [name]]) => ({ key, name }));
  const rest = Object.values(SCORED).reduce((t, [, words]) => t.replace(words, ""), text);
  return topics.length && !needsReviews(rest) ? topics : null;
}
