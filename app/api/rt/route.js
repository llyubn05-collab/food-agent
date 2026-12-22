// 임시 시험: 정해 둔 질문만 받는다. 끝나면 지운다
import { supabase } from "../../../lib/supabase";
import { isGhost } from "../../../lib/ghost";
import { kindOf } from "../../../lib/kinds";
export const maxDuration = 45;
const QS = ["2인 분위기 좋은 것 찾아줘", "소개팅하기 좋은 파스타", "조용한 카페"];
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash"];
export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const text = QS[Number(p.get("q"))], model = MODELS[Number(p.get("m"))], v = p.get("v");
  if (!text || !model) return new Response("", { status: 404 });
  const { data } = await supabase.rpc("nearby_restaurants", { my_lat: 37.4812, my_lon: 126.9527, radius_m: 1000, only_good_price: false, max_rows: 1000, sort_by: "distance" });
  const cafe = text.includes("카페");
  const names = data.filter((r) => !isGhost(r) && (kindOf(r) === "cafe") === cafe).map((r) => r.name);
  const style = "후기에서 사람들이 실제로 말한 구체적인 내용(자리, 조명, 음악, 창밖 풍경, 음식, 직원, 누구와 가기 좋은지)을 골라 써. '캐주얼', '트렌디', '아늑한 분위기'처럼 어느 가게에나 쓸 수 있는 말만 쓰지 마. 후기에 없는 내용은 지어내지 마.";
  const list = v !== "a" ? `\n[우리 가게 목록]에 있는 가게만 추천하고, 이름은 목록에 적힌 그대로 써. 영어 이름이면 목록에서 같은 가게의 한글 이름을 찾아 써.` : "";
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", signal: AbortSignal.timeout(40000), headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: `${v === "d" ? "먼저 구글 검색으로 조건에 맞는 가게를 다녀온 글을 찾아." : v === "c" ? "먼저 구글 지도에서 가게와 후기를 찾고, 구글 검색으로 그 가게를 다녀온 글도 찾아봐." : "먼저 구글 지도에서 가게와 후기를 찾아."} 찾은 가게만 추천해. ${style} 해요체로, 가게는 3곳, 한 곳에 한 줄씩 '가게이름: 이유' 형식으로 이유는 40~90자로 써. 인사말과 맺음말은 쓰지 마.${list}` }] },
      contents: [{ role: "user", parts: [{ text: `서울 관악구 서울대입구역 근처 가게를 구글 지도에서 찾아줘. 조건: ${text}${v !== "a" ? `\n[우리 가게 목록] ${names.join(", ")}` : ""}` }] }],
      ...(p.get("t") ? { generationConfig: { thinkingConfig: { thinkingLevel: p.get("t") } } } : {}), tools: v === "d" ? [{ googleSearch: {} }] : v === "c" ? [{ googleMaps: {} }, { googleSearch: {} }] : [{ googleMaps: {} }], toolConfig: { retrievalConfig: { latLng: { latitude: 37.4812, longitude: 126.9527 }, languageCode: "ko" } },
    }),
  });
  const d = await res.json(); const c = d.candidates?.[0];
  return Response.json({ q: text, model, v, ms: Date.now() - t0, n: names.length, error: d.error?.message, text: c?.content?.parts?.map((x) => x.text ?? "").join(""), sup: c?.groundingMetadata?.groundingSupports?.map((x) => [x.segment?.text?.slice(0, 60), x.groundingChunkIndices]), html: c?.groundingMetadata?.searchEntryPoint?.renderedContent?.length, src: c?.groundingMetadata?.groundingChunks?.map((x) => x.maps?.title ?? `WEB ${x.web?.title} ${x.web?.uri?.slice(0, 50)}`), queries: c?.groundingMetadata?.webSearchQueries, usage: d.usageMetadata });
}
