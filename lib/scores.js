// 가게 목록에 "내 점수"를 붙인다. 실패해도 목록은 그대로 보여 준다
export async function addMyScore(supabase, rows, myId) {
  if (!rows?.length) return rows ?? [];
  const { data } = await supabase.rpc("shop_extra", { shop_ids: rows.map((r) => r.id), my_id: myId ?? "" });
  const byId = new Map((data ?? []).map((x) => [x.id, x]));
  return rows.map((r) => ({ ...r, my_score: byId.get(r.id)?.my_score ?? null }));
}
