// 첫 화면 목록의 "추천 순": 가까운 곳 중에서 오래됐거나 점수가 좋거나 내 취향인 곳을 먼저 놓는다
// 가게를 하나씩 고르지 않고 모든 가게에 같은 규칙을 쓴다
import { isChain } from "./chains";
import { kindOf, labelOf, likeBonus } from "./kinds";

export function byBest(rows, foods = [], hour = new Date().getHours()) {
  const evening = hour >= 17 || hour < 4;
  const score = (r) => {
    let n = -r.distance_m / 500; // 500m 멀어질 때마다 1점을 뺀다
    n += Math.min(r.years_open ?? 0, 20) / 20; // 오래 영업한 집에 최대 1점
    if (r.n_ratings) n += (r.overall - 3) * 0.6;
    n += { 1: 1, 0: -1, "-1": -3 }[r.my_verdict] ?? 0; // 또가자, 쏘쏘, 별로
    n += likeBonus(r, foods) / 2; // 취향은 조금만. 크게 주면 좋아하는 음식만 줄줄이 나온다
    if (r.good_price) n += 0.4;
    if (isChain(r)) n -= 0.8;
    const kind = kindOf(r);
    if (kind === "cafe") n -= 0.8; // 먹을 곳을 찾는 화면이라 밥집을 먼저
    if (kind === "bar" && !evening) n -= 0.8; // 술집은 저녁 5시부터
    return n;
  };
  const left = rows.map((r) => ({ r, n: score(r), label: labelOf(r) })).sort((a, b) => b.n - a.n || a.r.id - b.r.id);
  // 앞쪽 60곳은 같은 업종이 이미 나온 만큼 0.4점씩 깎아서 여러 음식이 섞이게 한다
  const front = [], count = {};
  while (left.length && front.length < 60) {
    let at = 0, top = -Infinity;
    left.forEach((x, i) => { const n = x.n - (count[x.label] ?? 0) * 0.4; if (n > top) { top = n; at = i; } });
    const [x] = left.splice(at, 1);
    count[x.label] = (count[x.label] ?? 0) + 1;
    front.push(x);
  }
  return [...front, ...left].map((x) => x.r);
}
