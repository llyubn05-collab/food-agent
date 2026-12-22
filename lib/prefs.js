// 내 취향(좋아하는 음식, 중요한 점): 이 브라우저와 DB에 같이 저장해서 다른 기기에서도 이어진다
import { cleanPrefs } from "./kinds";
import { supabase } from "./supabase";
import { getUserId } from "./user";

const KEY = "matjip_prefs";

function local() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function keep(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 저장이 막혀도 이번 화면에서는 쓸 수 있다 */ }
}

// 아직 한 번도 답하지 않았으면 null
export async function loadPrefs() {
  const mine = local();
  if (mine) return cleanPrefs(mine);
  const { data } = await supabase.rpc("my_prefs", { my_id: getUserId() });
  if (data) keep(data);
  return data ? cleanPrefs(data) : null;
}

export async function savePrefs(p) {
  keep(p);
  const { error } = await supabase.rpc("save_prefs", { my_id: getUserId(), my_foods: p.foods, my_matters: p.matters });
  return error;
}
export const forgetPrefs = () => { try { localStorage.removeItem(KEY); } catch { /* 지울 것이 없다 */ } };
