// 에이전트 API: 사용자의 말 → AI 모델이 도구(DB 조회 함수)를 골라 호출 → 2~3곳 추천과 이유
// 이 파일은 서버(Vercel)에서만 실행돼요. API 키는 브라우저로 절대 나가지 않아요.
import OpenAI from "openai";
import { supabase } from "../../../lib/supabase";
import { addMyScore } from "../../../lib/scores";
import { tasteText } from "../../../lib/taste";
import { contextText, getContext } from "../../../lib/context";

// Google Gemini API 무료 등급. OpenAI와 같은 형식의 주소를 제공해서 openai 라이브러리로 부른다
// 환경변수 GEMINI_API_KEY(Google AI Studio에서 발급), GEMINI_MODEL(선택)
// 요청이 올 때 만든다 (빌드할 때는 키가 없어서)
const makeClient = () =>
  new OpenAI({ baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/", apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const DAILY_LIMIT = Number(process.env.AI_DAILY_LIMIT) || 15; // 한 사람이 하루에 추천받을 수 있는 횟수 (무료 한도를 모두가 나눠 쓴다)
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
        category: {
          type: "string",
          enum: ["한식", "일식", "중국식", "경양식", "분식", "커피숍", "호프/통닭", "기타", "외국음식전문점(인도,태국등)", "까페", "패스트푸드"],
          description: "인허가 업태. 생략하면 전체",
        },
        radius_m: { type: "integer", minimum: 100, maximum: 2000, description: "검색 반경(m). 기본 500" },
        exclude_bar: { type: "boolean", description: "술집 제외 여부" },
        only_good_price: { type: "boolean", description: "착한가격업소만" },
        sort_by: { type: "string", enum: ["distance", "score"], description: "distance=가까운 순, score=평점 높은 순" },
      },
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
- 반드시 도구로 찾은 식당만 추천해. 도구 결과에 없는 가게나 메뉴, 맛 평가를 지어내지 마.
- 데이터에는 가격 정보가 착한가격업소 메뉴와 이용자들이 남긴 1인 가격뿐이고, 업종은 대분류라 실제 메뉴와 다를 수 있어. 모르는 건 모른다고 말해.
- 최종 답은 한국어로 2~3곳. 가게마다 한 줄씩 쓰고 형식은 **가게이름** [#123] 이유. 가게 이름은 도구 결과의 name을 한 글자도 바꾸지 마. 이유는 데이터 근거(업종, 가격, 평점 등)로 45자 안쪽 해요체 한 문장이고, 거리, 업종 이름, 가게 이름은 화면에 따로 나오니 그대로 되풀이하지 말고 사용자가 한 말이나 날씨와 어떻게 맞는지 써. 예: 뜨끈한 국물을 찾으셔서 국밥집으로 골랐어요. 인사말과 맺음말은 쓰지 마. 꼭 알려야 할 주의만 맨 끝에 빈 줄을 두고 한 문장으로 써.
- 가격 조건이 있으면 good_price나 price_per_person으로 확인되는 곳을 먼저 추천해. 사용자가 가격을 말했는데 확인할 수 없는 곳을 넣을 때는 "가격 정보 없음"이라고 꼭 써. 가격을 말하지 않았으면 가격 정보가 없다는 말은 하지 마.
- "가성비", "메뉴가 다양", "분위기가 좋다", "혼밥하기 좋다"처럼 도구 결과에 근거가 없는 말은 쓰지 마.
- 지금 시간과 날씨는 업종과 거리를 고를 때 참고해. 사용자가 말한 조건이 항상 먼저야. 예: 비나 눈이 오거나 추우면 가까운 곳부터, 아침이나 야식 시간이면 술집·카페 여부를 확인.
- 영업시간은 데이터에 없어. 오전 10시 전이나 밤 9시 이후일 때만 영업 중인지 확인해 보라고 한 번 짧게 알려 줘. 그 밖의 시간에는 말하지 마. 배달과 포장은 꺼내지 마.
- rating은 이용자 모두의 평균 점수(n은 평가 수), my_score는 지금 묻는 사람이 준 점수야. 둘을 섞어 말하지 마. my_score가 높은 가게가 조건에 맞으면 우선 고려하고, n이 적으면 평가가 적다고 말해.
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

// 도구를 실제로 실행하는 부분: Supabase의 SQL 함수를 부른다
async function runTool(name, input, place, myId) {
  if (name === "search_restaurants") {
    const params = {
      my_lat: place.lat,
      my_lon: place.lon,
      radius_m: input.radius_m ?? 500,
      only_category: input.category ?? null,
      exclude_bar: input.exclude_bar ?? false,
      only_good_price: input.only_good_price ?? false,
      max_rows: 30,
      sort_by: input.sort_by ?? "distance",
    };
    // 가까운 30곳만 보면 조금 멀리 있는 "내가 평가한 가게"가 빠지므로, 점수 순 10곳도 같이 찾아 합친다
    const [near, rated] = await Promise.all([
      supabase.rpc("nearby_restaurants", params),
      supabase.rpc("nearby_restaurants", { ...params, max_rows: 10, sort_by: "score" }),
    ]);
    if (near.error) throw new Error(near.error.message);
    const merged = new Map(near.data.map((r) => [r.id, r]));
    (rated.data ?? []).filter((r) => r.n_ratings).forEach((r) => merged.set(r.id, r));
    const data = await addMyScore(supabase, [...merged.values()], myId);
    // 모델에게는 필요한 열만 짧게 보낸다 (토큰 = 비용 절약)
    return data.map((r) => ({
      id: r.id, name: r.name, card: r, category: r.category_sub || r.category, distance_m: r.distance_m,
      good_price: r.good_price ? `${r.good_price_menu} ${r.good_price_won}원` : null,
      years: r.years_open, is_bar: r.is_bar,
      my_score: r.my_score ?? null,
      rating: r.n_ratings ? { n: r.n_ratings, overall: r.overall, taste: r.taste, visual: r.visual, mood: r.mood, price: r.price, price_per_person: r.price_per_person } : null,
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
    const [shop] = await addMyScore(supabase, [data], myId);
    return { ...data, my_score: shop.my_score ?? null, card: shop, rating: s ?? null };
  }
  throw new Error(`알 수 없는 도구: ${name}`);
}

export async function POST(req) {
  const { message, place, myId } = await req.json();
  if (!message || !place?.lat) return Response.json({ error: "message와 place가 필요해요" }, { status: 400 });

  if (!process.env.GEMINI_API_KEY) {
    return Response.json({ error: "서버에 GEMINI_API_KEY가 없어요. Vercel 환경변수에 넣고 다시 배포해 주세요." }, { status: 500 });
  }

  // 오늘 남은 횟수 확인. DB 함수가 아직 없으면(오류) 막지 않고 통과시킨다
  const { data: left, error: limitError } = await supabase.rpc("use_ai", { my_id: String(myId ?? ""), daily_limit: DAILY_LIMIT });
  if (!limitError && left < 0) {
    return Response.json({ error: `오늘 AI 추천 ${DAILY_LIMIT}번을 다 썼어요. 내일 다시 쓸 수 있고, 아래 목록은 계속 볼 수 있어요.`, left: 0 }, { status: 429 });
  }

  // 날씨와 내 취향을 동시에 가져온다. 취향은 업종 이름과 금액만 AI에 보내고 내 코드는 보내지 않는다
  const [ctx, mine] = await Promise.all([
    getContext(),
    myId ? supabase.rpc("my_taste", { my_id: String(myId) }) : { data: null },
  ]);
  const taste = tasteText(mine.data);
  const messages = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `[기준 위치: ${place.name}] [지금: ${contextText(ctx)}]${taste ? ` [내 취향: ${taste}]` : ""}\n${message}` },
  ];
  const names = new Map(); // 도구 결과에 나온 식당 id → 이름 (답에 나온 곳을 화면에 버튼으로 보여 주기용)

  // 어디서 시간이 걸리는지 재기: AI 응답 시간과 DB 조회 시간을 따로 더한다
  const t0 = Date.now();
  const time = { ai: 0, db: 0, aiCalls: 0 };

  try {
    const client = makeClient();
    for (let step = 0; step < MAX_STEPS; step++) {
      const tAi = Date.now();
      const completion = await client.chat.completions.create({ model: MODEL, messages, tools });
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
        const picks = ids.filter((id) => names.has(id)).map((id) => ({ ...names.get(id), reason: reasons[id] ?? "" }));
        const reply = picks.length ? note : raw.replace(/\s*\[#\d+\]/g, ""); // 가게는 카드로 보여 주니 나머지 말만 남긴다
        return Response.json({ reply, picks, left: limitError ? null : left, time: { ...time, total: Date.now() - t0, region: process.env.VERCEL_REGION ?? "local" } });
      }

      messages.push(msg); // 모델이 어떤 도구를 불렀는지 대화에 남긴다 (Gemini가 붙인 서명까지 그대로 돌려줘야 함)
      for (const call of msg.tool_calls) {
        let content;
        try {
          const input = JSON.parse(call.function.arguments || "{}");
          const tDb = Date.now();
          const out = await runTool(call.function.name, input, place, myId);
          time.db += Date.now() - tDb;
          (Array.isArray(out) ? out : [out]).forEach((r) => names.set(r.id, { ...names.get(r.id), ...(r.card ?? {}) }));
          content = JSON.stringify(out, (key, value) => (["card", "lat", "lon"].includes(key) ? undefined : value)); // 화면용 값과 좌표는 AI에 안 보낸다
        } catch (e) {
          content = JSON.stringify({ error: String(e.message) });
        }
        messages.push({ role: "tool", tool_call_id: call.id, content });
      }
    }
    return Response.json({ error: "도구를 너무 많이 불러서 멈췄어요. 조건을 더 구체적으로 말해 주세요." }, { status: 500 });
  } catch (e) {
    if (e.status === 429) {
      return Response.json({ error: "지금은 AI를 쓰는 사람이 많아 무료 한도에 걸렸어요. 잠시 뒤에 다시 해 주세요." }, { status: 429 });
    }
    return Response.json({ error: e.message }, { status: 500 });
  }
}
