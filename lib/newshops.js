// 새로 오픈한 가게: 최근 두 달 안에 영업 신고를 한 가게를 고른 위치에서 가까운 순서로 찾는다
import { supabase } from "./supabase";

const DATA_UNTIL = "2026-12-18"; // 지금 DB에 들어 있는 가장 최근 영업 신고일
const since = new Date(new Date(DATA_UNTIL).getTime() - 61 * 86400000).toISOString().slice(0, 10);

// 한 층에 세 곳 이상이 한꺼번에 신고된 주소는 배달 전용 주방으로 보고 뺀다
const floor = (r) => r.road_address?.split("(")[0].trim();
function notKitchen(rows) {
  const count = {};
  rows.forEach((r) => { count[floor(r)] = (count[floor(r)] ?? 0) + 1; });
  return rows.filter((r) => count[floor(r)] < 3);
}

const load = () => supabase.from("restaurants")
  .select("id,name,category,category_sub,road_address,lat,lon,opened_on,good_price,good_price_menu,good_price_won,is_bar")
  .gte("opened_on", since).limit(300);

export async function searchNew(place) {
  const { data, error } = await load();
  if (error) return { data: [], error };
  const away = (r) => Math.round(Math.hypot((r.lat - place.lat) * 111000, (r.lon - place.lon) * 88000)); // 좁은 지역이라 평면 거리로 충분
  return { data: notKitchen(data).filter((r) => r.lat != null).map((r) => ({ ...r, distance_m: away(r) })).sort((a, b) => a.distance_m - b.distance_m) };
}

// 근처 목록에서 "새로 오픈"을 붙일 가게 번호
export const newIds = async () => new Set(((await load()).data ?? []).map((r) => r.id));
