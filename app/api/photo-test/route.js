// 임시 시험: 정해 둔 가게의 사진 원본이 밖에서 열리는지와 크기를 본다. 확인하면 지운다
import { supabase } from "../../../lib/supabase";
import { findShop, matchShop, shopPhotos } from "../../../lib/naver";
export async function GET() {
  const out = await Promise.all(["3982", "4337", "3213", "458", "1113", "4420", "2991"].map(async (id) => { try {
    const shop = await findShop(supabase, id); const hit = await matchShop(shop); const [p] = await shopPhotos(shop, hit);
    if (!p) return { id };
    const t = Date.now(); const r = await fetch(p.link, { headers: { "User-Agent": "Mozilla/5.0" } }); const b = Buffer.from(await r.arrayBuffer());
    const png = b.toString("latin1", 1, 4) === "PNG"; let size = png ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
    for (let i = 2; !png && b[0] === 0xff && i < b.length - 9;) { if (b[i] !== 0xff) break; const m = b[i + 1]; if (m >= 0xc0 && m <= 0xc3) { size = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; break; } i += 2 + b.readUInt16BE(i + 2); }
    return { name: hit.title, host: new URL(p.link).host, status: r.status, type: r.headers.get("content-type"), kb: Math.round(b.length / 1024), size, ms: Date.now() - t };
  } catch (e) { return { id, error: `${e.message} ${e.cause?.message ?? ""}` }; } }));
  return Response.json(out);
}
