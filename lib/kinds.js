// 가게를 밥집 / 카페 / 술집으로 나누고, 음식 종류를 가린다
// 신고된 업종은 "기타"나 "경양식"인데 실제로는 카페인 곳이 많아서 세부 업종과 가게 이름까지 본다
const CAFE = /카페|까페|커피|찻집|다방|빵\/도넛|베이커리|디저트|아이스크림|과자점|떡\/한과|coffee|cafe|bakery/i;

export function kindOf(r) {
  const label = r.category_sub || r.category || "";
  if (r.is_bar || /주점|호프|맥주|대포집/.test(label)) return "bar";
  if (CAFE.test(label)) return "cafe";
  if (!r.category_sub && CAFE.test(r.name)) return "cafe"; // 세부 업종이 없으면 이름으로 가린다
  return "meal";
}

// 음식 종류 → 업종이나 이름에 이 말이 있으면 그 음식으로 본다
export const FOODS = {
  한식: /한식|백반|국\/탕|찌개|구이|곱창|족발|보쌈|전\/부침개|냉면|칼국수|국밥|해산물/,
  일식: /일식|초밥|스시|라멘|돈가스|돈까스|카츠|우동|소바|덮밥|횟집/,
  중식: /중국|중식|마라|훠궈|양꼬치/,
  양식: /경양식|파스타|스테이크|피자|서양식|버거|패밀리레스트랑/,
  분식: /분식|김밥|떡볶이|만두/,
  아시안: /베트남|동남아|태국|인도|쌀국수|외국음식/,
  고기: /구이|고기|식육|삼겹|갈비|곱창|스테이크/,
  치킨: /치킨|통닭/,
  샐러드: /샐러드|샌드위치|포케/,
  카페: CAFE,
};
// 카페는 순위 대신 "주로 뭐 하러 가는지"를 두 개까지 고른다. 뒤의 설명은 화면에 보여 주고 AI가 찾을 때도 쓴다
export const CAFES = {
  "공부·작업": "자리 편하고 오래 있기 좋은 곳",
  "수다": "편하게 이야기하기 좋은 곳",
  "디저트": "케이크나 빵이 맛있는 곳",
  "커피": "커피 맛이 좋은 곳",
  "사진": "예쁘고 분위기 있는 곳",
  "혼자 쉬기": "조용하고 아늑한 곳",
};
export const MAX_CAFES = 2;
export const MATTERS = ["맛", "분위기", "서비스", "가격", "비주얼", "가까운 거리"];

export const isFood = (r, food) => FOODS[food]?.test(`${r.category_sub || r.category} ${r.name}`) ?? false;

// 좋아하는 음식이면 더해 줄 점수: 1순위 0.8점, 2순위 0.5점, 그다음은 0.3점
export function likeBonus(r, foods) {
  const at = foods.findIndex((f) => isFood(r, f));
  return at < 0 ? 0 : [0.8, 0.5][at] ?? 0.3;
}

// 화면이 보낸 값 중 우리가 아는 것만 남긴다
export const cleanPrefs = (p) => ({
  foods: (Array.isArray(p?.foods) ? p.foods : []).filter((f) => f in FOODS && f !== "카페").slice(0, 9),
  cafes: (Array.isArray(p?.cafes) ? p.cafes : []).filter((c) => c in CAFES).slice(0, MAX_CAFES),
  matters: (Array.isArray(p?.matters) ? p.matters : []).filter((m) => MATTERS.includes(m)).slice(0, 10),
});

// 목록에서 고르는 종류. 위에서부터 먼저 맞는 것으로 정한다
const TYPE_WORDS = [
  ["술집", /주점|술집|호프|맥주|대포집|바\(BAR\)|와인|이자카야|포장마차|포차|칵테일|펍/i],
  ["카페", new RegExp(`${CAFE.source}|도넛|빙수|와플|마카롱|요거트|주스`, "i")],
  ["치킨", /치킨|통닭|닭강정/],
  ["분식", /분식|김밥|떡볶이|만두|토스트/],
  ["중식", /중식|중국|짜장|짬뽕|마라|훠궈|양꼬치|양갈비|딤섬/],
  ["아시안", /베트남|태국|인도|쌀국수|동남아|아시아|멕시코|타코|케밥|외국음식/],
  ["일식", /일식|일본|초밥|스시|돈가스|돈까스|카츠|우동|소바|라멘|참치|오마카세|덮밥|텐동/],
  ["해산물", /해산물|해물|횟집|생선회|조개|아구|장어|낙지|쭈꾸미|주꾸미|오징어|꼬막|대게/],
  ["고기", /구이|고기|육류|삼겹|갈비|곱창|막창|대창|족발|보쌈|식육|한우|돼지|닭/],
  ["양식", /양식|이탈리아|파스타|피자|버거|스테이크|브런치|샌드위치|샐러드|포케|패스트푸드|프랑스|스페인|레스토랑/],
  ["한식", /한식|백반|국밥|국수|찌개|국\/|탕|냉면|순대|죽|비빔밥|두부|쌈밥|한정식|도시락|기사식당|뷔페|전골/],
];
export const TYPES = [...TYPE_WORDS.map(([type]) => type), "기타"];
const typeFrom = (text) => TYPE_WORDS.find(([, words]) => words.test(text))?.[0];
// 네이버 업종 → 세부 업종 → 가게 이름 → 신고된 업종 순서로 믿을 만한 것부터 본다
// "경양식"과 "기타"는 실제와 다른 곳이 많아서 이름보다 뒤에 둔다
const VAGUE = /경양식|기타|유흥/;
const subOf = (r) => (VAGUE.test(r.category_sub ?? "") ? "" : r.category_sub ?? "");
export const typeOf = (r, info) =>
  typeFrom(info?.path ?? "") ?? typeFrom(subOf(r)) ?? typeFrom(r.name) ?? typeFrom(r.category_sub ?? "") ?? typeFrom(r.category ?? "") ?? "기타";
// 화면에 보여 줄 업종 이름. 네이버 업종이 먼저고, "경양식"은 "양식"으로 합친다
export const labelOf = (r, info) => (info?.category || r.map_category || subOf(r) || typeOf(r)).replace("경양식", "양식").replace(/^기타$/, "음식점");
