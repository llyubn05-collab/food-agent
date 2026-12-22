"use client";
// 저장한 곳: 또가자/쏘쏘/별로로 나눠 보고, 고치고, 여러 곳을 한 번에 넣는다
import { labelOf } from "../lib/kinds";
import { useCallback, useEffect, useState } from "react";
import AddMany from "./AddMany";
import RatingForm from "./RatingForm";
import Sheet from "./Sheet";
import { Dish, FaceIcon, PinIcon, PenIcon } from "./Icons";
import { mapLink, naverMap } from "../lib/links";
import { VERDICTS } from "../lib/notes";
import { useShopInfo } from "../lib/shopinfo";
import { supabase } from "../lib/supabase";
import { track } from "../lib/track";
import { getUserId } from "../lib/user";

export default function Saved() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [only, setOnly] = useState(1); // 1 또가자 / 0 쏘쏘 / -1 별로
  const [edit, setEdit] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("my_notes", { my_id: getUserId() });
    setError(error ? "저장한 곳을 불러오지 못했어요." : "");
    setRows(data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function remove(r) {
    const { error } = await supabase.rpc("remove_note", { my_id: getUserId(), note_id: r.note_id });
    if (error) return setError(error.message);
    setEdit(null);
    load();
  }

  const shown = rows?.filter((r) => r.verdict === only) ?? [];
  const info = useShopInfo(shown.slice(0, 48).map((r) => r.id).filter(Boolean));
  const nameOf = (r) => info?.[r.id]?.name ?? r.name;
  return (
    <>
      <div className="seg" role="group" aria-label="기록 종류">
        {VERDICTS.map(([value, label]) => (
          <button type="button" key={value} className={only === value ? "on" : ""} aria-pressed={only === value} onClick={() => setOnly(value)}>
            <FaceIcon value={value} />{label} {rows?.filter((r) => r.verdict === value).length ?? ""}
          </button>
        ))}
      </div>
      {error && <p className="error">{error}</p>}
      {rows && !shown.length && !error && <p className="count">아직 없어요.</p>}
      <ul className="saved">
        {shown.map((r) => (
          <li key={r.note_id}>
            <Dish category={r.category_sub || r.category || ""} size={48} />
            <div>
              <h3>{nameOf(r)}</h3>
              <p className="meta">{r.id == null ? "직접 적은 곳" : labelOf(r, info?.[r.id])}</p>
              {r.memo && <p>{r.memo}</p>}
            </div>
            <a className="btn icon" aria-label={`${r.name} 지도`} title="지도" href={r.id == null ? naverMap(r.name) : mapLink(r)} target="_blank" rel="noreferrer" onClick={() => track("open_map", { from: "saved" })}><PinIcon /></a>
            <button type="button" className="icon" aria-label={`${r.name} 고치기`} title="고치기" onClick={() => setEdit(r)}><PenIcon /></button>
          </li>
        ))}
      </ul>
      <button type="button" className="more" onClick={() => setAdding(true)}>여러 곳 한 번에 넣기</button>

      {edit && (
        <Sheet title={edit.name} onClose={() => setEdit(null)}>
          <RatingForm shop={edit} onDone={() => { setEdit(null); load(); }} />
          <button type="button" className="more" onClick={() => remove(edit)}>목록에서 빼기</button>
        </Sheet>
      )}
      {adding && <AddMany start={only} onClose={() => setAdding(false)} onDone={() => { setAdding(false); load(); }} />}
    </>
  );
}
