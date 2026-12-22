// 임시 시험: 구글 지도 후기에 분위기·서비스·주차 이야기가 얼마나 있는지 본다. 시험이 끝나면 지운다
// 정해 둔 가게와 모델만 받아서 남이 마음대로 쓸 수 없게 한다
import { supabase } from "../../../lib/supabase";
import { findShop, matchShop } from "../../../lib/naver";
const IDS = ["5138","4337","3181","1750","2323","426","458","2164","3982","1509","3571","4307","3912","4527","624","3398","3377","444","2621","837"];
const MODELS = ["gemini-3.5-flash-lite"];
export const maxDuration = 40;

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const model = MODELS[Number(q.get("m") ?? 0)];
  if (!IDS.includes(q.get("id")) || !model) return new Response("", { status: 404 });
  const shop = await findShop(supabase, q.get("id"));
  const name = (await matchShop(shop).catch(() => null))?.title ?? shop.name;
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", signal: AbortSignal.timeout(35000), headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: `구글 지도에서 "${name}" (${shop.road_address})을 찾아서 후기에 나온 내용만으로 분위기, 서비스, 주차를 각각 한 줄(30자 안쪽)로 알려줘. 후기에 없으면 "없음"이라고 써. 가게를 못 찾으면 "못 찾음"이라고 써.` }] }],
      tools: [{ googleMaps: {} }], toolConfig: { retrievalConfig: { latLng: { latitude: shop.lat, longitude: shop.lon } } },
    }),
  });
  const d = await res.json();
  const c = d.candidates?.[0];
  return Response.json({ name, model, status: res.status, ms: Date.now() - t0, error: d.error?.message, text: c?.content?.parts?.map((p) => p.text).join(""),
    sources: c?.groundingMetadata?.groundingChunks?.map((x) => x.maps?.title), usage: d.usageMetadata });
}
