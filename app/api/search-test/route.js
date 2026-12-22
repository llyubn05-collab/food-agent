// 임시 시험: AI가 직접 웹을 검색해서 답할 수 있는지, 무료로 되는 모델이 있는지 본다. 시험이 끝나면 지운다
const MODELS = ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3.6-flash", "gemini-3.1-flash-lite", "gemini-2.5-pro"];
export const maxDuration = 50;

export async function GET(req) {
  const q = new URL(req.url).searchParams;
  const model = MODELS[Number(q.get("m") ?? -1)];
  if (!model) return new Response("", { status: 404 });
  const t0 = Date.now();
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST", signal: AbortSignal.timeout(45000), headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: "서울대입구역 근처에서 2명이 가기 분위기 좋은 식당 3곳을 웹에서 찾아서 이유와 함께 알려줘." }] }],
      ...(q.has("plain") ? {} : { tools: [{ google_search: {} }] }),
    }),
  });
  const d = await res.json();
  const c = d.candidates?.[0];
  return Response.json({ model, status: res.status, ms: Date.now() - t0, error: d.error?.message?.slice(0, 500), text: c?.content?.parts?.map((p) => p.text).join(""),
    searched: c?.groundingMetadata?.webSearchQueries, sources: c?.groundingMetadata?.groundingChunks?.map((x) => x.web?.title), usage: d.usageMetadata });
}
