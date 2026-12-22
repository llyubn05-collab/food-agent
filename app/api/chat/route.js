// 에이전트 API: 사용자의 말 → AI 모델이 도구(DB 조회 함수)를 골라 호출 → 2~3곳 추천과 이유
// 이 파일은 서버(Vercel)에서만 실행돼요. API 키는 브라우저로 절대 나가지 않아요.
import OpenAI from "openai";
import { supabase } from "../../../lib/supabase";
import { shopQuery } from "../../../lib/links";
import { addExtra, serviceText } from "../../../lib/service";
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
    description: "식당 하나의 특징 카드 정보(주소, 전화, 착한가격 메뉴, 영업 연수, 배달·포장 확인 결과, 평점)를 가져온다.",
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
- 최종 답은 한국어로 2~3곳, 각각 한두 줄 이유(거리, 업종, 배지, 평점 등 데이터 근거)를 붙여. 가게 이름은 도구 결과의 name을 한 글자도 바꾸지 말고 **굵게** 쓰고, 바로 뒤에 [#id]를 붙여. 예: **가게이름** [#123]
- 가격 조건이 있으면 good_price나 price_per_person으로 확인되는 곳을 먼저 추천해. 확인할 수 없는 곳을 넣을 때는 "가격 정보 없음"이라고 꼭 써.
- "가성비", "메뉴가 다양", "분위기가 좋다", "혼밥하기 좋다"처럼 도구 결과에 근거가 없는 말은 쓰지 마.
- 지금 시간과 날씨는 업종과 거리를 고를 때 참고해. 사용자가 말한 조건이 항상 먼저야. 예: 비나 눈이 오거나 추우면 가까운 곳부터, 아침이나 야식 시간이면 술집·카페 여부를 확인.
- 영업시간은 데이터에 없어. 이른 아침이나 밤 9시 이후에는 확인이 필요하다고 한 번만 짧게 알려 줘.
- delivery와 takeout은 이용자가 확인해 준 배달·포장 정보야. 값이 없으면 "미확인"이라는 뜻이지 안 된다는 뜻이 아니야. 배달이나 포장을 원하면 "가능"으로 확인된 곳을 먼저 추천하고, 미확인인 곳을 넣을 때는 "배달 미확인"이라고 꼭 써.
- 배달이면 거리가 덜 중요하니 반경을 1500m까지 넓혀도 돼. 가서 먹기면 가까운 곳을 우선해.
- rating은 이용자 모두의 평균 점수(n은 평가 수), my_score는 지금 묻는 사람이 준 점수야. 둘을 섞어 말하지 마. my_score가 높은 가게가 조건에 맞으면 우선 고려하고, n이 적으면 평가가 적다고 말해.
- [내 취향]이 있으면 조건이 비슷할 때만 참고하고, 이유로 쓸 때는 "평점이 높았던 업종"이라고 말해. 사용자가 말한 조건과 다르면 무시해.`;

// 도구를 실제로 실행하는 부분: Supabase의 SQL 함수를 부른다
async function runTool(name, input, place, mode, myId) {
  const service = (r) => ({ delivery: serviceText("배달", r.delivery)?.text ?? null, takeout: serviceText("포장", r.takeout)?.text ?? null });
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
    // 배달을 원하면 배달이 확인된 가게도 따로 찾아 합친다
    const [near, rated, delivered] = await Promise.all([
      supabase.rpc("nearby_restaurants", params),
      supabase.rpc("nearby_restaurants", { ...params, max_rows: 10, sort_by: "score" }),
      mode === "delivery"
        ? supabase.rpc("service_shop_ids", { what: "delivery" }).then(({ data }) =>
            data?.length ? supabase.rpc("nearby_restaurants", { ...params, max_rows: 10000 }).in("id", data).limit(20) : { data: [] })
        : { data: [] },
    ]);
    if (near.error) throw new Error(near.error.message);
    const merged = new Map(near.data.map((r) => [r.id, r]));
    (rated.data ?? []).filter((r) => r.n_ratings).forEach((r) => merged.set(r.id, r));
    (delivered.data ?? []).forEach((r) => merged.set(r.id, r));
    const data = await addExtra(supabase, [...merged.values()], myId);
    // 모델에게는 필요한 열만 짧게 보낸다 (토큰 = 비용 절약)
    return data.map((r) => ({
      id: r.id, name: r.name, lat: r.lat, lon: r.lon, q: shopQuery(r), category: r.category_sub || r.category, distance_m: r.distance_m,
      good_price: r.good_price ? `${r.good_price_menu} ${r.good_price_won}원` : null,
      years: r.years_open, is_bar: r.is_bar,
      ...service(r), my_score: r.my_score ?? null,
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
    const [shop] = await addExtra(supabase, [data], myId);
    return { ...data, ...service(shop), my_score: shop.my_score ?? null, q: shopQuery(data), rating: s ?? null };
  }
  throw new Error(`알 수 없는 도구: ${name}`);
}

export async function POST(req) {
  const { message, place, mode, myId } = await req.json();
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
    { role: "user", content: `[기준 위치: ${place.name}] [지금: ${contextText(ctx)}] [먹는 방식: ${mode === "delivery" ? "배달" : "가서 먹기"}]${taste ? ` [내 취향: ${taste}]` : ""}\n${message}` },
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
        const picks = ids.filter((id) => names.has(id)).map((id) => ({ id, ...names.get(id) }));
        const reply = raw.replace(/\s*\[#\d+\]/g, ""); // 화면에는 번호를 숨긴다
        return Response.json({ reply, picks, left: limitError ? null : left, time: { ...time, total: Date.now() - t0, region: process.env.VERCEL_REGION ?? "local" } });
      }

      messages.push(msg); // 모델이 어떤 도구를 불렀는지 대화에 남긴다 (Gemini가 붙인 서명까지 그대로 돌려줘야 함)
      for (const call of msg.tool_calls) {
        let content;
        try {
          const input = JSON.parse(call.function.arguments || "{}");
          const tDb = Date.now();
          const out = await runTool(call.function.name, input, place, mode, myId);
          time.db += Date.now() - tDb;
          (Array.isArray(out) ? out : [out]).forEach((r) => names.set(r.id, { name: r.name, q: r.q, lat: r.lat, lon: r.lon }));
          content = JSON.stringify(out, (key, value) => (["q", "lat", "lon"].includes(key) ? undefined : value)); // 검색어와 좌표는 화면용이라 AI에는 안 보낸다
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
