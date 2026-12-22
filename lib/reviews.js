// 분위기, 서비스처럼 다녀온 사람만 아는 질문은 AI가 구글 지도 후기와 웹 글을 직접 찾아보고 답한다
// 결제한 키에서만 된다. 안 되면 null을 돌려줘서 우리 데이터로 고르게 한다
import { PLACES } from "./places";
import { supabase } from "./supabase";

// 지도와 웹을 함께 볼 수 있는 모델로 묻는다(7~14초). 찾아보지 않고 기억으로 답할 때가 있는데, 그런 답은 버리고 더 생각하게 해서 다시 묻는다
// 그래도 안 되면 지도만 보는 빠른 모델로 묻는다(3초)
const BOTH = { model: "gemini-3.6-flash", tools: [{ googleMaps: {} }, { googleSearch: {} }], first: "먼저 구글 지도에서 가게와 후기를 찾고, 구글 검색으로 그 가게를 다녀온 글도 찾아봐." };
const TRIES = [
  { ...BOTH, think: "minimal", ms: 25000 },
  { ...BOTH, think: "low", ms: 22000 },
  { model: "gemini-3.5-flash-lite", tools: [{ googleMaps: {} }], first: "먼저 구글 지도에서 가게와 후기를 찾아.", think: "minimal", ms: 14000 },
];
// 모든 이용자를 합쳐 하루에 물어볼 수 있는 횟수. 구글 검색은 한 달 5,000번까지 무료이고 질문 하나에 3~7번 검색한다
// 20번 × 31일 × 8번 = 4,960번이라 무료분 안이다
const MAX_A_DAY = 20;
const COUNTER = "google-search-all-users-counter-3"; // ai_usage 표에서 이용자 번호 자리에 넣는 이름 (30~40자)

const letters = (s) => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
const away = (a, b) => Math.hypot((a.lat - b.lat) * 111000, (a.lon - b.lon) * 88000);
// 사용자의 정확한 좌표는 구글에 보내지 않고 가장 가까운 역의 좌표를 보낸다
export const stationOf = (place) => [...PLACES].sort((a, b) => away(a, place) - away(b, place))[0];

// rows: 역 근처의 우리 가게. 이 안에서만 고르게 해서 이름이 한글로 나오고 모두 카드로 이어진다
// skip: 방금 본 가게 이름. 다시 골라 달라고 할 때 뺀다
export async function askReviews(station, text, rows, skip = []) {
  // 횟수를 DB에서 센다. 다 썼거나 셀 수 없으면 부르지 않는다
  const { data: left, error } = await supabase.rpc("use_ai", { my_id: COUNTER, daily_limit: MAX_A_DAY });
  if (error || left == null || left < 0) return null;
  let late = false; // 너무 오래 걸린 질문은 같은 모델로 다시 묻지 않고 빠른 모델로 넘어간다
  for (const one of TRIES) {
    if (late && one.model === BOTH.model) continue;
    const found = await ask(one, station, text, rows, skip);
    if (found?.items) return found;
    late = found === "late";
  }
  return null;
}

async function ask({ model, tools, ms, first, think }, station, text, rows, skip) {
  const names = rows.map((r) => r.name).filter((n) => !skip.includes(n));
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST", signal: AbortSignal.timeout(ms),
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `${first} 찾은 가게만 추천해.
- [우리 가게 목록]에 있는 가게만 추천하고, 이름은 목록에 적힌 그대로 써. 영어 이름이면 목록에서 같은 가게의 한글 이름을 찾아 써.
- 이유에는 다녀온 사람들이 실제로 말한 구체적인 내용(자리, 조명, 음악, 창밖 풍경, 음식, 직원, 누구와 가기 좋은지)을 골라 써. '캐주얼', '트렌디', '아늑한 분위기'처럼 어느 가게에나 쓸 수 있는 말만 쓰지 마.
- 찾은 글에 없는 내용은 지어내지 마. 사용자가 물어본 조건을 확인하지 못했으면 그렇다고 밝혀. 묻지 않은 조건은 꺼내지 마.
- 서로 다른 가게 3곳을 해요체로, 한 곳에 한 줄씩 '가게이름: 이유' 형식으로 써. 이유는 40~90자. 인사말과 맺음말은 쓰지 마.` }] },
        contents: [{ role: "user", parts: [{ text: `서울 관악구 ${station.name} 근처에서 찾아줘. 조건: ${text}\n[우리 가게 목록] ${names.join(", ")}\n알고 있는 내용으로 답하지 말고, 반드시 지금 찾아본 뒤에 답해. 오래 걸리지 않게 구글 검색은 모두 합쳐 4번까지만 해.` }] }],
        generationConfig: { thinkingConfig: { thinkingLevel: think } },
        tools, toolConfig: { retrievalConfig: { latLng: { latitude: station.lat, longitude: station.lon }, languageCode: "ko" } },
      }),
    });
    const data = await res.json();
    if (!res.ok) { console.log("후기 찾기 실패:", model, res.status, data.error?.message?.slice(0, 200)); return null; }
    return readAnswer(data.candidates?.[0], rows);
  } catch (e) {
    console.log("후기 찾기 실패:", model, e.name);
    return e.name === "TimeoutError" ? "late" : null;
  }
}

// 답을 한 줄(가게 하나)씩 나누고, 구글이 근거로 표시한 출처를 줄마다 붙인다. 출처가 없는 줄은 믿을 수 없으니 버린다
export function readAnswer(answer, rows) {
  const said = answer?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  const { groundingChunks = [], groundingSupports = [], searchEntryPoint } = answer?.groundingMetadata ?? {};
  const items = [];
  for (const line of said.split("\n")) {
    const [, name, reason] = line.replace(/\*\*/g, "").match(/^[\s*\-•]*(?:\d+\.\s*)?([^:：]{2,40})[:：]\s*(.+)$/) ?? [];
    if (!name) continue;
    const proof = groundingSupports.filter((s) => s.segment?.text && line.includes(s.segment.text.trim())).flatMap((s) => s.groundingChunkIndices ?? []);
    const sources = [...new Map(proof.map((i) => groundingChunks[i]).map((c) => (c?.maps ? { ...c.maps, map: true } : c?.web))
      .filter((s) => /^https:\/\//.test(s?.uri ?? ""))
      .map((s) => [s.uri, { map: Boolean(s.map), title: (s.title ?? "").replace(/ - Google Maps$/, "") || "출처", uri: s.uri }])).values()];
    const shop = sameShop(name, rows);
    if (sources.length && !items.some((x) => x.name === name.trim() || (shop && x.id === shop.id))) items.push({ id: shop?.id ?? null, name: name.trim(), reason: reason.trim(), sources });
  }
  // 웹을 검색했으면 구글이 준 검색어 단추를 함께 보여 줘야 한다 (구글 약관)
  return items.length ? { items, search: searchEntryPoint?.renderedContent ?? null } : null;
}

// 답에 적힌 이름과 같은 우리 가게. 이름이 같거나 한쪽이 다른 쪽을 품고 있으면 같은 가게로 본다
function sameShop(name, rows) {
  const a = letters(name);
  if (a.length < 2) return null;
  return rows.find((r) => letters(r.name) === a)
    ?? rows.find((r) => { const b = letters(r.name); return b.length >= 3 && a.length >= 3 && (a.startsWith(b) || b.startsWith(a) || (a.length >= 4 && b.includes(a))); });
}
