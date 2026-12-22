// 메뉴 검색 순위: 네이버 데이터랩 검색어 트렌드에서 20대(19~29세)의 최근 7일을 비교한다
// 데이터랩은 한 번에 5개까지만 비교해 주고 숫자는 "가장 큰 값을 100으로 둔 비율"이다
// 그래서 모든 요청에 같은 메뉴(BASE)를 넣고, 그 메뉴의 몇 배인지로 바꿔서 서로 비교한다
import { MENUS } from "../../../lib/menus";
import { hasNaver, naverTrend } from "../../../lib/naver";

export const dynamic = "force-dynamic";
const BASE = "국밥";
const TOP = 10;
const DAY = 86400000;
const ymd = (t) => new Date(t).toISOString().slice(0, 10);

function rank(list, key) {
  return new Map([...list].sort((a, b) => b[key] - a[key]).map((m, i) => [m.name, i]));
}

export async function GET() {
  if (!hasNaver()) return Response.json({ items: [] });
  const today = Date.now() + 9 * 3600000; // 한국 날짜
  const middle = ymd(today - 7 * DAY); // 이날부터가 이번 7일, 그 앞이 지난 7일
  const others = Object.keys(MENUS).filter((m) => m !== BASE);
  const groups = [];
  for (let i = 0; i < others.length; i += 4) groups.push([BASE, ...others.slice(i, i + 4)]);
  try {
    const answers = await Promise.all(groups.map((names) => naverTrend({
      startDate: ymd(today - 14 * DAY), endDate: ymd(today - DAY), timeUnit: "date", ages: ["3", "4"],
      keywordGroups: names.map((name) => ({ groupName: name, keywords: [name] })),
    })));
    const menus = new Map();
    for (const { results } of answers) {
      const sums = results.map((r) => ({
        name: r.title,
        now: r.data.filter((d) => d.period >= middle).reduce((s, d) => s + d.ratio, 0),
        before: r.data.filter((d) => d.period < middle).reduce((s, d) => s + d.ratio, 0),
      }));
      const base = sums.find((s) => s.name === BASE);
      sums.forEach((s) => menus.set(s.name, { name: s.name, now: s.now / base.now, before: s.before / base.before }));
    }
    const list = [...menus.values()];
    const now = rank(list, "now");
    const before = rank(list, "before");
    const items = [...now.keys()].slice(0, TOP).map((name) => ({ name, move: before.get(name) - now.get(name) }));
    // 하루에 한 번 바뀌는 숫자라 6시간 동안 같은 답을 재사용한다
    return Response.json({ items }, { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=3600" } });
  } catch (e) {
    return Response.json({ items: [], error: e.message }, { status: 502 });
  }
}
