// 가게 목록에 "내 점수"와 또가자 표시를 붙인다. 실패해도 목록은 그대로 보여 준다
export async function addMyScore(supabase, rows, myId) {
  if (!rows?.length) return rows ?? [];
  const { data } = await supabase.rpc("shop_extra", { shop_ids: rows.map((r) => r.id), my_id: myId ?? "" });
  const byId = new Map((data ?? []).map((x) => [x.id, x]));
  return rows.map((r) => {
    const x = byId.get(r.id);
    return { ...r, my_score: x?.my_score ?? null, my_verdict: x?.my_verdict ?? null, my_memo: x?.my_memo ?? null };
  });
}
