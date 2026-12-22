// 또가자 / 쏘쏘 / 별로 기록
import { supabase } from "./supabase";
import { getUserId } from "./user";

export const VERDICTS = [[1, "또가자"], [0, "쏘쏘"], [-1, "별로"]];
export const verdictText = (v) => VERDICTS.find(([value]) => value === v)?.[1] ?? "";

export const saveNote = ({ id, name, verdict, memo }) =>
  supabase.rpc("save_note", { my_id: getUserId(), shop_id: id ?? null, shop_name: name, my_verdict: verdict, my_memo: memo ?? "" });

// "오늘 다른 사람들이 고른 곳"에 셀 한 표. 실패해도 화면은 그대로 쓴다
export const pickShop = (id) => { supabase.rpc("pick_shop", { my_id: getUserId(), shop_id: id }).then(() => {}); };

// 적은 이름과 비슷한 가게를 찾는다. 띄어쓰기는 무시한다 (멜로우스트리트 = 멜로우 스트리트)
const flat = (s) => s.toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
const far = (r) => Math.hypot((r.lat ?? 0) - 37.4812, (r.lon ?? 0) - 126.9527); // 지점이 여러 개면 서울대입구역에 가까운 곳을 먼저
export async function findByName(name) {
  const word = flat(name);
  if (!word) return [];
  const { data } = await supabase.from("restaurants").select("id,name,category,category_sub,road_address,lat,lon")
    .ilike("name", `%${[...word].join("%")}%`).limit(30);
  return (data ?? []).filter((r) => flat(r.name).includes(word)).sort((a, b) => (flat(b.name) === word) - (flat(a.name) === word) || far(a) - far(b)).slice(0, 4);
}
