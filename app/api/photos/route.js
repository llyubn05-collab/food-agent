// 가게 하나의 사진 최대 3장. 카드가 화면 가까이 왔을 때만 부른다. 저장하지 않고 보여 주기만 한다
import { supabase } from "../../../lib/supabase";
import { findShop, hasNaver, readTicket, shopPhotos } from "../../../lib/naver";

export async function GET(req) {
  const hit = hasNaver() && readTicket(new URL(req.url).searchParams.get("ticket"));
  if (!hit) return Response.json({ photos: [] }, { status: 400 });
  const shop = await findShop(supabase, String(hit.id));
  if (!shop) return Response.json({ photos: [] }, { status: 404 });
  try {
    return Response.json({ photos: await shopPhotos(shop, hit) });
  } catch (e) {
    return Response.json({ photos: [], error: e.message }, { status: 502 });
  }
}
