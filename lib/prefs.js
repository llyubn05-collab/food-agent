// 내 취향(좋아하는 음식, 중요한 점): 이 브라우저와 DB에 같이 저장해서 다른 기기에서도 이어진다
import { CAFES, cleanPrefs } from "./kinds";
import { supabase } from "./supabase";
import { getUserId } from "./user";

const KEY = "matjip_prefs";

function local() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function keep(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 저장이 막혀도 이번 화면에서는 쓸 수 있다 */ }
}

// DB에는 음식과 중요한 점 두 칸뿐이라, 카페 취향은 음식 칸 맨 끝에 "카페에서 2,1"처럼 번호로 넣는다
const NAMES = Object.keys(CAFES);
const pack = (p) => (p.cafes?.length ? [...p.foods, `카페에서 ${p.cafes.map((c) => NAMES.indexOf(c)).join(",")}`] : p.foods);
const unpack = (d) => ({ ...d, cafes: (d.foods?.find((f) => f.startsWith("카페에서 "))?.slice(5).split(",") ?? []).map((i) => NAMES[i]) });

// 아직 한 번도 답하지 않았으면 null
export async function loadPrefs() {
  const mine = local();
  if (mine) return cleanPrefs(mine);
  const { data } = await supabase.rpc("my_prefs", { my_id: getUserId() });
  if (!data) return null;
  const saved = cleanPrefs(unpack(data));
  keep(saved);
  return saved;
}

export async function savePrefs(p) {
  keep(p);
  const { error } = await supabase.rpc("save_prefs", { my_id: getUserId(), my_foods: pack(p), my_matters: p.matters });
  return error;
}
export const forgetPrefs = () => { try { localStorage.removeItem(KEY); } catch { /* 지울 것이 없다 */ } };
