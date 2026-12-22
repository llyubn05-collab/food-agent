// 에이전트 API: 사용자의 말 → AI 모델이 도구(DB 조회 함수)를 골라 호출 → 2~3곳 추천과 이유
// 이 파일은 서버(Vercel)에서만 실행돼요. API 키는 브라우저로 절대 나가지 않아요.
import OpenAI from "openai";
import { askReviews, stationOf } from "../../../lib/reviews";
import { needsReviews, scoredTopics } from "../../../lib/route";
import { supabase } from "../../../lib/supabase";
import { verdictText } from "../../../lib/notes";
import { addMyScore } from "../../../lib/scores";
import { isChain } from "../../../lib/chains";
import { isFoodPath, isGhost } from "../../../lib/ghost";
import { hasNaver, matchShop } from "../../../lib/naver";
import { FOODS, cleanPrefs, isFood, kindOf, labelOf } from "../../../lib/kinds";
import { tasteText } from "../../../lib/taste";
import { contextText, getContext } from "../../../lib/context";

// Google Gemini API 무료 등급. OpenAI와 같은 형식의 주소를 제공해서 openai 라이브러리로 부른다
// 환경변수 GEMINI_API_KEY(Google AI Studio에서 발급), GEMINI_MODEL(선택)
// 요청이 올 때 만든다 (빌드할 때는 키가 없어서)
const makeClient = () =>
  new OpenAI({ baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/", apiKey: process.env.GEMINI_API_KEY, maxRetries: 0 });
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT) || 15; // 한 사람이 하루에 추천받을 수 있는 횟수 (무료 한도를 모두가 나눠 쓴다)
const TIME_LIMIT = 12000; // AI를 기다리는 시간(ms). 넘으면 조건에 맞는 곳을 우리가 직접 고른다
const MAX_STEPS = 6; // 도구 호출을 무한히 반복하지 않게 하는 안전장치 (비용 보호)

// 모델에게 보여 줄 "쓸 수 있는 도구" 목록. 모델은 SQL을 직접 쓰지 않고 조건값만 정해요.
const toolDefs = [
  {
    name: "search_restaurants",
    description:
      "사용자의 현재 기준 위치 주변 관악구 식당을 조건으로 찾는다. 결과는 가까운 순(또는 평점 순)이며 최대 30곳. 조건을 바꿔 여러 번 호출해도 된다.",
    parameters: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["meal", "cafe", "bar"],
          description: "meal=밥집(식사, 혼밥, 점심, 저녁, 국물 등 먹는 이야기는 모두), cafe=카페(커피, 디저트, 빵, 카공), bar=술집(술, 안주, 2차). 분명하지 않으면 meal",
        },
        food: { type: "string", enum: Object.keys(FOODS).filter((f) => f !== "카페"), description: "음식 종류. 사용자가 말했을 때만 넣고, 아니면 생략" },
        radius_m: { type: "integer", minimum: 100, maximum: 2000, description: "검색 반경(m). 기본 500" },
        only_good_price: { type: "boolean", description: "착한가격업소만" },
        sort_by: { type: "string", enum: ["distance", "score"], description: "distance=가까운 순, score=평점 높은 순" },
      },
      required: ["kind"],
    },
  },
  {
    name: "get_restaurant_detail",
    description: "식당 하나의 특징 카드 정보(주소, 전화, 착한가격 메뉴, 영업 연수, 평점)를 가져온다.",
    parameters: {
      type: "object",
      properties: { id: { type: "integer", description: "search_restaurants 결과의 id" } },
      required: ["id"],
    },
  },
];

// OpenAI 형식으로 감싸기
const tools = toolDefs.map((t) => ({ type: "function", function: t }));

const SYSTEM = `너는 서울대생을 위한 관악구 "오늘 뭐 먹지" 추천 도우미야.
- 반드시 미리 찾은 가게나 도구로 찾은 식당만 추천해. 도구 결과에 없는 가게나 메뉴, 맛 평가를 지어내지 마.
- 데이터에는 가격 정보가 착한가격업소 메뉴와 이용자들이 남긴 1인 가격뿐이고, 업종은 대분류라 실제 메뉴와 다를 수 있어. 모르는 건 모른다고 말해.
- 최종 답은 한국어로 3곳(조건에 맞는 곳이 모자라면 2곳). 가게마다 한 줄씩 쓰고 형식은 **가게이름** [#123] 이유. 가게 이름은 도구 결과의 name을 한 글자도 바꾸지 마. 이유는 그 가게의 facts에 있는 내용만 써서 사용자가 한 말과 이어지게 45자 안쪽 해요체 한 문장으로 써. facts가 비어 있으면 이유를 쓰지 말고 **가게이름** [#123]만 써. 점수나 정보가 없다는 말을 이유로 쓰지 마. 거리와 가게 이름은 화면에 따로 나오니 되풀이하지 마. 예: 혼자 먹기 좋은 국밥이고 7,000원이라 부담이 적어요. "업종", "골라보았어요", "위치해 있어요" 같은 딱딱한 말은 쓰지 마. 인사말과 맺음말은 쓰지 마. 꼭 알려야 할 주의만 맨 끝에 빈 줄을 두고 한 문장으로 써.
- 가격 조건이 있으면 good_price나 price_per_person으로 확인되는 곳을 먼저 추천해. 사용자가 가격을 말했는데 확인할 수 없는 곳을 넣을 때는 "가격 정보 없음"이라고 꼭 써. 가격을 말하지 않았으면 가격 정보가 없다는 말은 하지 마.
- 조용함, 아늑함, 분위기, 친절함, 편안함은 rating의 mood나 service 점수가 있을 때만 말할 수 있어. 사용자가 이런 걸 원했는데 점수가 없으면 업종과 거리로 고르고, 맨 끝에 "분위기 평가가 아직 없어서 사진이나 블로그로 확인해 보세요."라고 한 번만 써. 이유 문장에 "차분한", "아늑한", "편하게 먹기 좋은" 같은 말을 지어내지 마.
- "가성비", "메뉴가 다양", "분위기가 좋다", "혼밥하기 좋다"처럼 도구 결과에 근거가 없는 말은 쓰지 마.
- 지금 시간과 날씨는 업종과 거리를 고를 때 참고해. 사용자가 말한 조건이 항상 먼저야. 예: 비나 눈이 오거나 추우면 가까운 곳부터, 아침이나 야식 시간이면 술집·카페 여부를 확인.
- 영업시간은 데이터에 없어. 오전 10시 전이나 밤 9시 이후일 때만 영업 중인지 확인해 보라고 한 번 짧게 알려 줘. 그 밖의 시간에는 말하지 마. 배달과 포장은 꺼내지 마.
- rating은 이용자 모두의 평균 점수(n은 평가 수), my_score는 지금 묻는 사람이 준 점수야. 둘을 섞어 말하지 마. my_score가 높은 가게가 조건에 맞으면 우선 고려하고, n이 적으면 평가가 적다고 말해.
- 밥 이야기면 kind=meal, 카페 이야기면 kind=cafe로만 찾아. 밥을 찾는 사람에게 카페를, 카페를 찾는 사람에게 밥집을 추천하지 마.
- my_verdict가 "또가자"면 이 사람이 다시 가고 싶어 한 곳이야. 조건에 맞으면 한 곳까지만 넣고 나머지는 새로운 곳으로 채워. 이유에는 "또가자에 저장한 곳이에요"라고 말해. "쏘쏘"는 다른 곳이 있으면 피해.
- [중요한 점]은 rating에 그 점수가 있을 때만 이유로 써. 점수가 없으면 분위기나 서비스가 좋다고 말하지 마.
- [내 취향]이 있으면 조건이 비슷할 때만 참고하고, 이유로 쓸 때는 "평점이 높았던 업종"이라고 말해. 사용자가 말한 조건과 다르면 무시해.`;

// AI의 답을 가게별 이유와 나머지 말로 나눈다. 형식: **가게이름** [#123] 이유
function splitReply(raw) {
  const reasons = {};
  const note = [];
  let last = null; // 이유가 다음 줄에 올 때를 위해 바로 앞 가게를 기억한다
  for (const line of raw.split("\n")) {
    const hit = line.match(/\[#(\d+)\]\s*(.*)$/);
    const text = (hit ? hit[2] : line).replace(/\*\*/g, "").replace(/\[#\d+\]/g, "").replace(/^[\s:：\-–•*]+/, "").trim();
    if (hit) { last = hit[1]; reasons[last] = text; }
    else if (!text) { if (last && reasons[last]) last = null; }
    else if (last) reasons[last] = `${reasons[last]} ${text}`.trim();
    else note.push(text);
  }
  return { reasons, note: note.join("\n") };
}

// 뜻 없는 이유("평가 점수를 찾을 수 없는 곳이에요", "오랜 영업 연수를 기록하고 있어요")나 근거 없는 말은 버리고 확인된 사실로 바꾼다
const EMPTY = /연수|기록하고|점수를 찾|평가가 없|점수가 없|정보가? 없|정보는 없|확인할 수 없|확인이 어|데이터|업종|위치해|골라보|취향에 맞춰|선호하시|아늑|차분|조용|친절|편안|분위기|맛있|다양한|날씨|간식/;
function cleanReason(reason, shop, text) {
  const known = facts(shop, text);
  return !reason || EMPTY.test(reason) ? known.slice(0, 2).join(" ") : reason;
}

// 말에 종류가 분명히 드러나면 AI의 판단보다 먼저 쓴다. 두 가지가 섞였거나 없으면 AI가 정한다
function kindFromWords(text) {
  const t = text.replace(/술\s*(말고|없이|빼고|안)/g, "");
  const cafe = /카페|커피|디저트|케이크|카공|빵/.test(t);
  const meal = /밥|식사|점심|저녁|아침|국물|한 끼|고기|면 /.test(t);
  const bar = /술|맥주|소주|안주|와인|2차/.test(t);
  if (cafe + meal + bar !== 1) return null;
  return cafe ? "cafe" : meal ? "meal" : "bar";
}

// 도구를 실제로 실행하는 부분: Supabase의 SQL 함수를 부른다
// me: { id 내 코드, prefs 고른 취향, kind 말에서 분명히 드러난 종류, text 사용자가 한 말 }
async function runTool(name, input, place, me, nearest = 20) {
  if (name === "search_restaurants") {
    const kind = me.kind ?? input.kind ?? "meal";
    // 말에 없는데 취향만 보고 음식 종류를 좁혔으면 푼다. 취향은 고를 때 참고만 한다
    if (me.prefs.foods.includes(input.food) && !FOODS[input.food].test(me.text) && !me.text.includes(input.food)) delete input.food;
    const { data: near, error } = await supabase.rpc("nearby_restaurants", {
      my_lat: place.lat,
      my_lon: place.lon,
      radius_m: input.radius_m ?? 500,
      only_good_price: input.only_good_price ?? false,
      max_rows: 1000,
      sort_by: input.sort_by ?? "distance",
    });
    if (error) throw new Error(error.message);
    // 종류가 다른 곳과 "별로"였던 곳은 AI에게 아예 보여 주지 않는다
    // 요리 주점으로 신고된 밥집도 있어서, 또가자에 저장한 곳은 술집이어도 밥집 추천에 남긴다
    const mine = await addMyScore(supabase, near.filter((r) => !isGhost(r) && (!input.food || isFood(r, input.food))), me.id);
    const pool = mine.filter((r) => r.my_verdict !== -1 && (kindOf(r) === kind || (kind === "meal" && r.my_verdict === 1 && kindOf(r) === "bar")));
    // 가까운 곳에 또가자, 점수가 있는 곳, 좋아하는 음식을 더한다
    const liked = input.food ? [] : me.prefs.foods.slice(0, 2).flatMap((f) => pool.filter((r) => isFood(r, f)).slice(0, 6));
    const data = [...new Map([
      ...pool.slice(0, nearest), ...pool.filter((r) => r.good_price).slice(0, 8), ...pool.filter((r) => r.my_verdict === 1).slice(0, 5), ...pool.filter((r) => r.n_ratings).slice(0, 8), ...liked,
    ].map((r) => [r.id, r])).values()];
    const { data: service } = await supabase.from("rating_summary").select("restaurant_id,service").in("restaurant_id", data.filter((r) => r.n_ratings).map((r) => r.id));
    const serviceOf = new Map((service ?? []).map((x) => [x.restaurant_id, x.service]));
    // 모델에게는 필요한 열만 짧게 보낸다 (토큰 = 비용 절약)
    return data.map((r) => ({
      id: r.id, name: r.name, card: r, category: labelOf(r), distance_m: r.distance_m,
      good_price: r.good_price ? `${r.good_price_menu} ${r.good_price_won}원` : null,
      facts: facts(r, me.text),
      my_score: r.my_score ?? null, my_verdict: r.my_verdict == null ? null : verdictText(r.my_verdict),
      rating: r.n_ratings ? { n: r.n_ratings, overall: r.overall, taste: r.taste, visual: r.visual, mood: r.mood, price: r.price, service: serviceOf.get(r.id) ?? null, price_per_person: r.price_per_person } : null,
    }));
  }
  if (name === "get_restaurant_detail") {
    const { data, error } = await supabase
      .from("restaurants")
      .select("id,name,category,category_sub,road_address,phone,lat,lon,years_open,good_price,good_price_menu,good_price_won,is_bar")
      .eq("id", input.id)
      .single();
    if (error) throw new Error(error.message);
    const { data: s } = await supabase.from("rating_summary").select("*").eq("restaurant_id", input.id).maybeSingle();
    const [shop] = await addMyScore(supabase, [data], me.id);
    return { ...data, my_score: shop.my_score ?? null, card: shop, rating: s ?? null };
  }
  throw new Error(`알 수 없는 도구: ${name}`);
}

// 말에 음식 종류가 있으면 찾는다 (초밥 → 일식). "고기"처럼 두 종류에 걸치면 더 정확히 맞는 이름을 먼저 본다
function foodFromWords(text) {
  const names = Object.keys(FOODS).filter((f) => f !== "카페");
  return names.find((f) => text.includes(f)) ?? names.find((f) => FOODS[f].test(text));
}

// 말에서 바로 알 수 있는 조건으로 가게를 찾고 점수 순으로 놓는다. 점수의 근거는 모두 우리가 가진 데이터다
const SOUP = /국물|국밥|탕|찌개|뜨끈|해장/;
const ALONE = /혼밥|혼자|1인/;
const CHEAP = /가성비|저렴|싼|싸게|착한/;
// 말한 금액 (만 원 이하 → 10000, 8천원 → 8000). 없으면 null
function budget(text) {
  const man = text.match(/(\d*)\s*만\s*(?:(\d)\s*천)?\s*원/);
  if (man) return (Number(man[1]) || 1) * 10000 + (Number(man[2]) || 0) * 1000;
  const chun = text.match(/(\d+)\s*천\s*원/);
  if (chun) return Number(chun[1]) * 1000;
  return Number(text.match(/(\d{1,2},?\d{3})\s*원/)?.[1].replace(",", "")) || null;
}
const MOOD = /분위기|데이트|조용|아늑|예쁜/;
const ONE_BOWL = /국밥|국\/탕|찌개|덮밥|라멘|돈가스|돈까스|카츠|우동|소바|분식|김밥|초밥|백반|국수|버거|카레|샌드위치|만두/;
const FOR_GROUP = /구이|고기|삼겹|갈비|족발|보쌈|곱창|전골|해산물|뷔페|샤브|닭갈비|찜|횟집|참치/;
const isSoup = (r) => /국\/탕|찌개|국밥|순대국|해장국|전골/.test(label(r)) && !/곱창|대창/.test(label(r));
const label = (r) => `${r.category_sub ?? r.category ?? ""} ${r.name}`;

// 이 가게를 고른 까닭 중 데이터로 확인되는 것만 문장으로 만든다. AI는 이 안에서만 이유를 쓴다
function facts(r, text) {
  return [
    r.my_verdict === 1 && "또가자에 저장한 곳이에요.",
    SOUP.test(text) && isSoup(r) && "국물 요리를 하는 집이에요.",
    ALONE.test(text) && ONE_BOWL.test(label(r)) && !FOR_GROUP.test(label(r)) && "혼자 먹기 좋은 한 그릇 메뉴예요.",
    r.good_price && `${r.good_price_menu} ${r.good_price_won?.toLocaleString()}원인 착한가격업소예요.`,
    r.n_ratings > 0 && `이용자 ${r.n_ratings}명이 평균 ${r.overall}점을 줬어요.`,
    r.years_open >= 10 && `${Math.floor(r.years_open)}년째 영업하고 있어요.`,
  ].filter(Boolean);
}

async function findFirst(place, me, seen) {
  const input = { food: foodFromWords(me.text), only_good_price: false };
  const found = await runTool("search_restaurants", input, place, me, 1000);
  const words = me.text.split(/\s+/).filter((w) => w.length >= 2); // "초밥"처럼 이름이나 업종에 그대로 있는 말
  const max = budget(me.text);
  const score = ({ card: r }) => {
    const t = label(r);
    let n = -r.distance_m / 500;
    if (SOUP.test(me.text) && isSoup(r)) n += 5;
    if (words.some((w) => t.includes(w))) n += 4;
    if ((max || CHEAP.test(me.text)) && r.good_price) n += max && r.good_price_won > max ? -4 : 4;
    if (max && r.price_per_person) n += r.price_per_person > max ? -4 : 4;
    if (ALONE.test(me.text)) n += FOR_GROUP.test(t) ? -2 : ONE_BOWL.test(t) ? 1 : 0;
    if (r.my_verdict === 1) n += 1;
    if (r.my_verdict === 0) n -= 1;
    if (me.prefs.foods.some((f) => isFood(r, f))) n += 0.7;
    if (r.good_price) n += 0.4;
    if (r.n_ratings) n += (r.overall - 3) * 0.6;
    n += Math.min(r.years_open ?? 0, 10) / 20; // 오래 버틴 집에 최대 0.5점
    if (isChain(r) && !words.some((w) => r.name.includes(w))) n -= MOOD.test(me.text) ? 2 : 0.8;
    if (seen.has(r.id)) n -= 6; // 다시 골라 달라고 하면 방금 본 곳은 뒤로
    return n;
  };
  const sorted = found.map((x) => ({ x, n: score(x) })).sort((p, q) => q.n - p.n).map((p) => p.x);
  // 같은 업종만 몰리지 않게 업종마다 2곳까지. 먹고 싶은 음식을 말했으면 그대로 둔다
  const count = {};
  const mixed = me.kind === "cafe" || input.food || SOUP.test(me.text) ? sorted : sorted.filter((x) => (count[x.category] = (count[x.category] ?? 0) + 1) <= 2);
  // 금액을 말했으면 그 금액 안이라고 확인되는 곳만. 3곳이 안 되면 나머지로 채운다
  const cheap = max ? sorted.filter(({ card: r }) => (r.good_price && r.good_price_won <= max) || (r.price_per_person && r.price_per_person <= max)) : [];
  const list = await checkOnMap((cheap.length >= 5 ? cheap : mixed).slice(0, 12), me);
  return list.slice(0, 6); // 점수가 높은 6곳만 AI에게 보인다. 많이 보여 주면 점수와 상관없이 취향 음식만 고른다
}

// 네이버지도에 없는 가게(문을 닫았거나 신고만 된 곳)를 뺀다. 네이버가 답하지 않으면 그대로 둔다
// 네이버에서 받은 이름과 업종은 화면에만 쓰고 AI에는 보내지 않는다
async function checkOnMap(list, me) {
  if (!hasNaver()) return list;
  const checked = await Promise.all(list.map(async (x) => {
    const slow = new Promise((resolve) => setTimeout(() => resolve(undefined), 2500));
    const hit = await Promise.race([matchShop(x.card).catch(() => undefined), slow]);
    if (hit) x.card = { ...x.card, map_name: hit.title, map_category: hit.category };
    return { x, hit };
  }));
  // 신고된 업종은 밥집인데 네이버에는 카페로 나오는 곳(또는 그 반대)도 뺀다
  const cafe = (hit) => kindOf({ name: hit.title, category_sub: hit.category }) === "cafe";
  const right = ({ hit }) => !hit || (isFoodPath(hit.path) && cafe(hit) === (me.kind === "cafe"));
  const good = checked.filter((c) => c.hit && right(c));
  if (good.length >= 3) return good.map((c) => c.x);
  const rest = checked.filter((c) => c.hit !== null && right(c)).map((c) => c.x);
  return rest;
}

// 후기로만 알 수 있는 것을 물었는데 확인할 방법이 없었을 때 솔직하게 알리는 말
const NOT_CHECKED = "물어본 조건은 아직 확인하지 못해서 가깝고 오래된 곳 위주로 골랐어요. 블로그에서 한 번 확인해 보세요.";

// 걸어갈 만한 1.5km 안의 가게 모두. Supabase는 한 번에 1,000줄까지만 주므로 나눠 받는다
async function walkable(place) {
  const pages = await Promise.all([0, 1000, 2000].map((from) => supabase.rpc("nearby_restaurants", { my_lat: place.lat, my_lon: place.lon, radius_m: 1500, only_good_price: false, max_rows: 3000, sort_by: "distance" }).range(from, from + 999)));
  return pages.flatMap((p) => p.data ?? []);
}

// 우리 이용자 평가로 고르기: 3명 이상이 평가했고 물어본 항목이 모두 4점 이상인 곳. 3곳이 안 되면 null (아직 평가가 부족하다)
const ENOUGH_PEOPLE = 3, GOOD_SCORE = 4;
async function pickByRatings(place, me, seen) {
  const topics = scoredTopics(me.text);
  if (!topics) return null;
  const near = await walkable(place);
  const food = foodFromWords(me.text);
  const rated = near.filter((r) => r.n_ratings >= ENOUGH_PEOPLE && !isGhost(r) && !seen.has(r.id) && (food ? isFood(r, food) : !me.kind || kindOf(r) === me.kind));
  if (rated.length < 3) return null;
  const { data: sums } = await supabase.from("rating_summary").select("restaurant_id,mood,service,taste").in("restaurant_id", rated.slice(0, 200).map((r) => r.id));
  const sumOf = new Map((sums ?? []).map((s) => [s.restaurant_id, s]));
  const average = (r) => topics.reduce((n, t) => n + Number(sumOf.get(r.id)[t.key]), 0) / topics.length;
  const good = rated.filter((r) => topics.every((t) => Number(sumOf.get(r.id)?.[t.key]) >= GOOD_SCORE)).sort((a, b) => average(b) - average(a));
  const mine = (await addMyScore(supabase, good.slice(0, 12), me.id)).filter((r) => r.my_verdict !== -1);
  const found = await checkOnMap(mine.map((card) => ({ card })), me);
  if (found.length < 3) return null;
  return found.slice(0, 3).map(({ card: r }) => ({ ...r, reason: `이용자 ${r.n_ratings}명이 ${topics.map((t) => `${t.name} ${Number(sumOf.get(r.id)[t.key]).toFixed(1)}점`).join(", ")}을 줬어요.` }));
}

export const maxDuration = 60; // 후기를 찾아볼 때는 10초 넘게 걸리기도 한다

export async function POST(req) {
  const { message, place, myId, prefs, seen } = await req.json();
  if (!message || !place?.lat) return Response.json({ error: "message와 place가 필요해요" }, { status: 400 });

  if (!process.env.GEMINI_API_KEY) {
    return Response.json({ error: "서버에 GEMINI_API_KEY가 없어요. Vercel 환경변수에 넣고 다시 배포해 주세요." }, { status: 500 });
  }

  // 오늘 남은 횟수 확인. DB 함수가 아직 없으면(오류) 막지 않고 통과시킨다
  const { data: left, error: limitError } = await supabase.rpc("use_ai", { my_id: String(myId ?? ""), daily_limit: DAILY_LIMIT });
  if (!limitError && left < 0) {
    return Response.json({ error: `오늘 AI 추천 ${DAILY_LIMIT}번을 다 썼어요. 내일 다시 쓸 수 있고, 아래 목록은 계속 볼 수 있어요.`, left: 0 }, { status: 429 });
  }

  // 분위기, 서비스, 주차처럼 다녀온 사람만 아는 것: 우리 이용자 평가가 충분하면 그걸로 고르고,
  // 부족하면 AI가 구글 지도 후기와 웹 글을 찾아본다. 그것도 안 되면 아래에서 우리 데이터로 고른다
  if (needsReviews(message)) {
    const t = Date.now();
    const old = Array.isArray(seen) ? seen.filter(Number.isInteger).slice(0, 50) : [];
    const picks = await pickByRatings(place, { id: myId, kind: kindFromWords(message), text: message }, new Set(old));
    if (picks) return Response.json({ picks, reply: "", from: "ratings", left: limitError ? null : left, time: { ai: 0, total: Date.now() - t } });
    const station = stationOf(place);
    const [near, { data: skip }] = await Promise.all([walkable(station), old.length ? supabase.from("restaurants").select("name").in("id", old) : { data: [] }]);
    // 카페를 물었으면 카페만, 아니면 카페를 뺀 곳에서. 어디에나 있는 프랜차이즈는 빼고 가까운 500곳만 보낸다 (글자 수 = 비용)
    const cafe = kindFromWords(message) === "cafe";
    const rows = near.filter((r) => !isGhost(r) && !isChain(r) && (kindOf(r) === "cafe") === cafe).slice(0, 500);
    const found = await askReviews(station, message, rows, skip?.map((r) => r.name));
    if (found) {
      const byId = new Map(rows.map((r) => [r.id, r]));
      const picks = await addMyScore(supabase, found.items.map((x) => byId.get(x.id)).filter(Boolean), myId);
      return Response.json({ found, picks, left: limitError ? null : left, time: { ai: Date.now() - t, total: Date.now() - t } });
    }
  }

  // 날씨와 내 취향을 동시에 가져온다. 취향은 업종 이름과 금액만 AI에 보내고 내 코드는 보내지 않는다
  const [ctx, mine] = await Promise.all([
    getContext(),
    myId ? supabase.rpc("my_taste", { my_id: String(myId) }) : { data: null },
  ]);
  const taste = tasteText(mine.data);
  const me = { id: myId, prefs: cleanPrefs(prefs), kind: kindFromWords(message), text: message };
  // 좋아하는 음식은 후보 점수에 이미 들어 있어서 AI에는 보내지 않는다 (보내면 그것만 고른다)
  const likes = me.prefs.matters.length ? `[중요한 점: ${me.prefs.matters.join(", ")}]` : "";
  const messages = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `[기준 위치: ${place.name}] [지금: ${contextText(ctx)}]${likes ? ` ${likes}` : ""}${taste ? ` [내 취향: ${taste}]` : ""}\n${message}` },
  ];
  const names = new Map(); // 도구 결과에 나온 식당 id → 이름 (답에 나온 곳을 화면에 버튼으로 보여 주기용)

  // 어디서 시간이 걸리는지 재기: AI 응답 시간과 DB 조회 시간을 따로 더한다
  const t0 = Date.now();
  const time = { ai: 0, db: 0, aiCalls: 0 };

  const remember = (out) => (Array.isArray(out) ? out : [out]).forEach((r) => names.set(r.id, { ...names.get(r.id), ...(r.card ?? {}) }));
  // 화면용 값과 좌표, 메모는 AI에 안 보낸다
  const forAI = (out) => JSON.stringify(out, (key, value) => (["card", "lat", "lon", "my_memo"].includes(key) ? undefined : value));

  let first = [];
  try {
    // 말에서 알 수 있는 조건으로 먼저 찾아서 함께 보낸다. 이 안에서 고를 수 있으면 AI를 한 번만 부르면 된다
    const tFirst = Date.now();
    first = await findFirst(place, me, new Set(Array.isArray(seen) ? seen.slice(0, 50) : []));
    time.db += Date.now() - tFirst;
    remember(first);
    messages[1].content += `\n\n[미리 찾은 가게: 반경 500m, 추천 점수가 높은 순서] ${forAI(first)}\n특별한 까닭이 없으면 앞에 있는 곳부터 골라. 이 안에 조건에 맞는 곳이 3곳 있으면 도구를 부르지 말고 바로 답해. 반경이나 음식 종류를 바꿔야 할 때만 도구를 불러.`;

    // 거리를 따로 말하지 않았고 후보가 3곳 넘으면 AI는 고르기만 한다
    const enough = first.length >= 3 && !/km|키로|미터|\d\s*m|멀|분 거리/i.test(message);
    const client = makeClient();
    for (let step = 0; step < MAX_STEPS; step++) {
      const tAi = Date.now(); // 고를 가게가 3곳 이상 모이면 더 찾지 않고 바로 답하게 한다 (AI를 두 번만 불러 빨라진다)
      const completion = await client.chat.completions.create({ model: MODEL, messages, tools, reasoning_effort: "minimal", tool_choice: enough || (step > 0 && names.size >= 3) ? "none" : "auto" }, { timeout: Math.max(1000, TIME_LIMIT - (Date.now() - t0)) });
      time.ai += Date.now() - tAi;
      time.aiCalls += 1;
      // 정상 응답이 아니면 받은 내용을 그대로 보여 줘서 원인을 찾는다
      const msg = completion?.choices?.[0]?.message;
      if (!msg) {
        console.log("Gemini 응답:", JSON.stringify(completion).slice(0, 1000));
        return Response.json({ error: `AI 응답 형식이 이상해요: ${JSON.stringify(completion).slice(0, 300)}` }, { status: 502 });
      }

      // 도구 호출이 없으면 최종 답
      if (!msg.tool_calls?.length) {
        const raw = msg.content ?? "";
        // 답에 적힌 [#id] 중 실제 도구 결과에 있던 가게만 버튼으로 만든다
        const ids = [...new Set([...raw.matchAll(/\[#(\d+)\]/g)].map((m) => Number(m[1])))];
        const { reasons, note } = splitReply(raw);
        const picks = ids.filter((id) => names.has(id)).map((id) => ({ ...names.get(id), reason: cleanReason(reasons[id], names.get(id), message) }));
        const reply = picks.length ? (needsReviews(message) ? NOT_CHECKED : note.split("\n").filter((line) => !line.includes("분위기 평가")).join("\n")) : raw.replace(/\s*\[#\d+\]/g, ""); // 가게는 카드로 보여 주니 나머지 말만 남긴다
        return Response.json({ reply, picks, left: limitError ? null : left, time: { ...time, total: Date.now() - t0, region: process.env.VERCEL_REGION ?? "local" } });
      }

      messages.push(msg); // 모델이 어떤 도구를 불렀는지 대화에 남긴다 (Gemini가 붙인 서명까지 그대로 돌려줘야 함)
      for (const call of msg.tool_calls) {
        let content;
        try {
          const input = JSON.parse(call.function.arguments || "{}");
          const tDb = Date.now();
          const out = await runTool(call.function.name, input, place, me);
          time.db += Date.now() - tDb;
          remember(out);
          content = forAI(out);
        } catch (e) {
          content = JSON.stringify({ error: String(e.message) });
        }
        messages.push({ role: "tool", tool_call_id: call.id, content });
      }
    }
    return Response.json({ error: "도구를 너무 많이 불러서 멈췄어요. 조건을 더 구체적으로 말해 주세요." }, { status: 500 });
  } catch (e) {
    // AI가 늦거나(시간 초과) 바쁘면(429, 503) 조건에 맞는 가까운 곳을 직접 골라 준다
    if (e instanceof OpenAI.APIConnectionError || e.status) {
      console.log("AI 대신 직접 고름:", e.status ?? e.name, Date.now() - t0);
      const picks = first.slice(0, 3).map(({ card }) => ({ ...card, reason: facts(card, message)[0] ?? "" }));
      if (picks.length) return Response.json({ picks, reply: needsReviews(message) ? NOT_CHECKED : "AI가 바빠서 조건에 맞는 순서로 골랐어요.", left: limitError ? null : left, why: e.status ?? e.name });
      return Response.json({ error: "지금은 AI가 바빠요. 잠시 뒤에 다시 눌러 주세요." }, { status: 503 });
    }
    return Response.json({ error: e.message }, { status: 500 });
  }
}
