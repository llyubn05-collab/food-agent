// 취향 학습: 이만큼 기록이 쌓이면 추천에 반영한다 (적을 때는 우연에 흔들려서)
export const MIN_RATINGS = 10;

// AI에게 알려 줄 한 줄 (업종별 취향 점수가 뚜렷한 것만)
export function tasteText(t) {
  if (!t || t.n < MIN_RATINGS) return "";
  const pick = (list) => list.map((c) => c.cat).join(", ");
  const like = pick(t.categories.filter((c) => c.pref >= 0.2).slice(0, 3));
  const dislike = pick(t.categories.filter((c) => c.pref <= -0.2).slice(-3));
  return [like && `좋아하는 업종: ${like}`, dislike && `점수가 낮았던 업종: ${dislike}`, t.usual_won && `보통 쓰는 1인 금액: ${t.usual_won}원`]
    .filter(Boolean).join(" / ");
}
