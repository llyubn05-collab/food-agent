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
export const MATTERS = ["맛", "분위기", "서비스", "가격", "비주얼", "가까운 거리"];

export const isFood = (r, food) => FOODS[food]?.test(`${r.category_sub || r.category} ${r.name}`) ?? false;

// 좋아하는 음식이면 더해 줄 점수: 1순위 0.8점, 2순위 0.5점, 그다음은 0.3점
export function likeBonus(r, foods) {
  const at = foods.findIndex((f) => isFood(r, f));
  return at < 0 ? 0 : [0.8, 0.5][at] ?? 0.3;
}

// 화면이 보낸 값 중 우리가 아는 것만 남긴다
export const cleanPrefs = (p) => ({
  foods: (Array.isArray(p?.foods) ? p.foods : []).filter((f) => f in FOODS).slice(0, 10),
  matters: (Array.isArray(p?.matters) ? p.matters : []).filter((m) => MATTERS.includes(m)).slice(0, 10),
});
