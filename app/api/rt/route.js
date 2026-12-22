// 임시 시험: 정해 둔 질문 하나만. 끝나면 지운다
import { supabase } from "../../../lib/supabase";
import { isGhost } from "../../../lib/ghost";
import { isChain } from "../../../lib/chains";
import { kindOf } from "../../../lib/kinds";
import { askReviews, stationOf } from "../../../lib/reviews";
export const maxDuration = 60;
export async function GET(req) {
  const q = ["친절한 초밥집", "친절한 초밥집", "분위기 좋은 술집", "서비스 좋은 고깃집"][Number(new URL(req.url).searchParams.get("i"))] ?? "친절한 초밥집";
  const { data } = await supabase.rpc("nearby_restaurants", { my_lat: 37.4812, my_lon: 126.9527, radius_m: 1500, only_good_price: false, max_rows: 1000, sort_by: "distance" });
  const rows = data.filter((r) => !isGhost(r) && !isChain(r) && kindOf(r) !== "cafe").slice(0, 500);
  const raw = []; const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => { const t = Date.now(); const r = await real(u, o); if (String(u).includes("generateContent")) { const d = await r.clone().json(); const c = d.candidates?.[0]; raw.push({ ms: Date.now() - t, status: r.status, err: d.error?.message, fin: c?.finishReason, text: c?.content?.parts, q: c?.groundingMetadata?.webSearchQueries, sup: c?.groundingMetadata?.groundingSupports?.length, chunks: c?.groundingMetadata?.groundingChunks?.length }); } return r; };
  const out = await askReviews(stationOf({ lat: 37.4812, lon: 126.9527 }), q, rows);
  globalThis.fetch = real;
  return Response.json({ n: rows.length, ok: Boolean(out), total: raw.length, raw, items: out?.items });
}
