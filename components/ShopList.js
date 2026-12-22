"use client";
// 가게 카드 목록: 네이버에 있는 가게만 10곳씩 보여 주고 "더 보기"로 늘린다. focusId가 오면 그 카드까지 펼치고 이동한다
import { useEffect, useState } from "react";
import ShopCard from "./ShopCard";
import { getInfo } from "../lib/shopinfo";

const STEP = 10;
const PART = 12; // 한 번에 확인하는 가게 수
const all = () => true;

// 네이버 확인에 실패한 가게는 한 번 더 묻고, 그래도 모르면 뺀다
async function check(ids) {
  const info = await getInfo(ids);
  const unknown = ids.filter((id) => info[id] === undefined);
  if (!unknown.length) return info;
  await new Promise((resolve) => setTimeout(resolve, 1200));
  return { ...info, ...(await getInfo(unknown)) };
}

// strict: 네이버가 아예 답하지 않을 때도 확인 안 된 가게를 보여 주지 않는다 (새로 오픈)
// showNew: 네이버에 아직 없는 가게도 표시를 달아 보여 준다
// keep(가게, 네이버 정보): 네이버 업종까지 본 뒤 조건에 맞는지 한 번 더 가린다
export default function ShopList({ rows, basket, onRated, focusId, keep = all, strict = false, showNew = false, onShown, fresh }) {
  const [shown, setShown] = useState(STEP);
  const [list, setList] = useState({ rows: null, ok: [], next: 0 }); // ok: 확인된 가게, next: 다음에 확인할 자리
  const now = list.rows === rows ? list : { rows, ok: [], next: 0 };
  const more = now.next < rows.length;
  const busy = more && now.ok.length < shown;

  useEffect(() => { setShown(STEP); }, [rows]);
  useEffect(() => {
    if (!busy) return;
    let live = true;
    const part = rows.slice(now.next, now.next + PART);
    check(part.map((r) => r.id)).then((info) => {
      const down = !strict && part.every((r) => info[r.id] === undefined); // 네이버가 멈춘 때는 우리 정보로라도 보여 준다
      if (live) setList({ rows, ok: [...now.ok, ...part.filter((r) => (info[r.id] || down || (showNew && info[r.id] === null)) && keep(r, info[r.id]))], next: now.next + PART });
    });
    return () => { live = false; };
  }, [rows, busy, now.next, keep, strict, showNew]);

  const count = Math.min(now.ok.length, shown);
  useEffect(() => { onShown?.(now.ok.slice(0, count)); }, [now.ok, count, onShown]); // 지도에는 화면에 나온 가게만 표시한다

  useEffect(() => {
    const picked = rows.find((r) => r.id === focusId?.id);
    if (!picked) return;
    // 지도에서 고른 가게가 아직 목록에 없으면 맨 앞에 놓는다
    setList((old) => (old.rows !== rows || old.ok.slice(0, shown).some((r) => r.id === picked.id) ? old : { ...old, ok: [picked, ...old.ok.filter((r) => r.id !== picked.id)] }));
    setTimeout(() => document.getElementById(`shop-${picked.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  }, [focusId]);

  return (
    <>
      <ul className="cards">{now.ok.slice(0, shown).map((r) => <ShopCard key={r.id} r={r} basket={basket} onRated={onRated} showNew={showNew} isNew={fresh?.has(r.id)} />)}</ul>
      {busy && <p className="count">가게를 확인하는 중...</p>}
      {!busy && !now.ok.length && rows.length > 0 && <p className="meta">{strict ? "지금은 가게를 확인할 수 없어요. 잠시 뒤에 다시 열어 주세요." : "네이버지도에서 확인되는 가게가 없어요."}</p>}
      {!busy && (more || now.ok.length > shown) && <button type="button" className="more" onClick={() => setShown(shown + STEP)}>더 보기</button>}
    </>
  );
}
