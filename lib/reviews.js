// 분위기, 서비스, 주차처럼 우리 데이터로 알 수 없는 질문은 구글 지도 후기를 볼 수 있는 AI에게 맡긴다
// 무료 등급에서는 쓸 수 없다. 결제가 없으면 구글이 429를 돌려주고, 그때는 null을 돌려줘서 우리 데이터로 고르게 한다
import { PLACES } from "./places";
import { supabase } from "./supabase";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
// 모든 이용자를 합쳐 하루에 부를 수 있는 횟수. 구글 무료분은 한 달 5,000번인데 질문 하나가 여러 번으로 셀 수 있다
// 50번 × 31일 = 1,550번이라 질문 하나가 3번씩 세어져도 무료분 안이다
const MAX_A_DAY = 50;
const COUNTER = "google-reviews-all-users-counter"; // ai_usage 표에서 이용자 번호 자리에 넣는 이름 (30~40자)

const letters = (s) => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
const away = (a, b) => Math.hypot((a.lat - b.lat) * 111000, (a.lon - b.lon) * 88000);

// skip: 방금 본 가게 이름. 다시 골라 달라고 할 때 뺀다
export async function askReviews(place, text, skip = []) {
  // 가끔 지도를 찾아보지 않고 답할 때가 있어서 한 번만 더 물어본다 (횟수는 따로 센다)
  return (await askOnce(place, text, skip)) ?? askOnce(place, text, skip);
}

async function askOnce(place, text, skip) {
  // 횟수를 DB에서 센다. 다 썼거나 셀 수 없으면 부르지 않는다
  const { data: left, error } = await supabase.rpc("use_ai", { my_id: COUNTER, daily_limit: MAX_A_DAY });
  if (error || left == null || left < 0) return null;

  // 사용자의 정확한 좌표는 보내지 않고 가장 가까운 역의 좌표를 보낸다
  const station = [...PLACES].sort((a, b) => away(a, place) - away(b, place))[0];
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST", signal: AbortSignal.timeout(25000),
      headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "먼저 구글 지도에서 가게를 찾고, 찾은 가게만 추천해. 조건에 딱 맞는 곳이 없으면 가장 가까운 후보를 추천하고 무엇을 확인하지 못했는지 말해. 후기에 나온 내용만 이유로 쓰고, 후기에 없는 말은 지어내지 마. 이유는 물어본 조건에 대한 후기 내용부터 써. 사용자가 물어본 조건을 후기에서 확인하지 못했으면 그 조건 이야기는 후기에 없다고 밝혀. 묻지 않은 조건은 꺼내지 마. 가격이나 거리를 추측하지 마. 한국어 해요체로 답해. 가게는 3곳까지, 한 곳에 한 줄씩 '가게이름: 이유' 형식으로 80자 안쪽으로 써. 가게이름은 한글 이름이 있으면 한글로 써. 인사말과 맺음말은 쓰지 마." }] },
        contents: [{ role: "user", parts: [{ text: `서울 관악구 ${station.name} 근처 음식점이나 카페를 구글 지도에서 찾아줘. 조건: ${text}${skip.length ? `\n이미 본 곳이라 빼줘: ${skip.join(", ")}` : ""}` }] }],
        tools: [{ googleMaps: {} }],
        toolConfig: { retrievalConfig: { latLng: { latitude: station.lat, longitude: station.lon }, languageCode: "ko" } },
      }),
    });
    const data = await res.json();
    if (!res.ok) { console.log("구글 후기 검색 실패:", res.status, data.error?.message?.slice(0, 200)); return null; }
    const answer = data.candidates?.[0];
    const chunks = answer?.groundingMetadata?.groundingChunks ?? [];
    const sources = [...new Map(chunks.map((c) => c.maps).filter((m) => /^https:\/\//.test(m?.uri ?? "")).map((m) => [m.uri, { title: (m.title ?? "").replace(/ - Google Maps$/, ""), uri: m.uri }])).values()];
    const said = answer?.content?.parts?.map((p) => p.text ?? "").join("").trim();
    if (!sources.length) console.log("구글 후기 근거 없음:", answer?.finishReason, said?.slice(0, 200));
    return said && sources.length ? { text: said, sources } : null; // 출처가 없는 답은 근거가 없으니 쓰지 않는다
  } catch (e) {
    console.log("구글 후기 검색 실패:", e.name);
    return null;
  }
}

// 구글이 찾은 가게 중 우리 데이터에도 있는 곳을 찾는다. 이름이 같거나 한쪽이 다른 쪽을 품고 있으면 같은 가게로 본다
// 출처 제목은 영어일 때가 많아서 답에 적힌 이름(줄마다 "이름: 이유")을 먼저 본다
export function sameShops({ text, sources }, rows) {
  const names = [...text.split("\n").map((line) => line.match(/^[\s*\-•\d.]*([^:：]{2,40})[:：]/)?.[1]), ...sources.map((s) => s.title)];
  const found = names.map((name) => {
    const a = letters(name ?? "");
    if (a.length < 2) return null;
    const exact = rows.find((r) => letters(r.name) === a);
    return exact ?? rows.find((r) => { const b = letters(r.name); return b.length >= 3 && a.length >= 3 && (a.startsWith(b) || b.startsWith(a) || (a.length >= 4 && b.includes(a))); });
  });
  return [...new Map(found.filter(Boolean).map((r) => [r.id, r])).values()].slice(0, 3);
}
