// 배달·포장 가능 여부: 사용자가 직접 확인해 준 결과를 글로 바꾼다 (공공데이터와 공개 API에는 이 정보가 없다)
export const KINDS = [["delivery", "배달"], ["takeout", "포장"]];

export function serviceText(label, s) {
  if (!s || s.yes === s.no) return s ? { text: `${label} 확인이 엇갈려요`, state: "mixed" } : null;
  const ok = s.yes > s.no;
  return { text: `${label} ${ok ? "가능" : "안 됨"} · ${ok ? s.yes : s.no}명 확인`, state: ok ? "yes" : "no" };
}

// 가게 목록에 추가 정보(배달·포장, 내 점수)를 붙인다. 실패해도 목록은 그대로 보여 준다
export async function addExtra(supabase, rows, myId) {
  if (!rows?.length) return rows ?? [];
  const { data } = await supabase.rpc("shop_extra", { shop_ids: rows.map((r) => r.id), my_id: myId ?? "" });
  const byId = new Map((data ?? []).map((x) => [x.id, x]));
  return rows.map((r) => {
    const x = byId.get(r.id);
    return x ? { ...r, delivery: x.delivery, takeout: x.takeout, my_score: x.my_score, my_count: x.my_visits } : r;
  });
}
