"use client";
// 가게 카드 목록: 10곳씩 보여 주고 "더 보기"로 늘린다. focusId가 오면 그 카드까지 펼치고 이동한다
import { useEffect, useState } from "react";
import ShopCard from "./ShopCard";

const STEP = 10;
export default function ShopList({ rows, basket, onRated, focusId }) {
  const [shown, setShown] = useState(STEP);
  useEffect(() => { setShown(STEP); }, [rows]);
  useEffect(() => {
    const at = rows.findIndex((r) => r.id === focusId?.id);
    if (at < 0) return;
    setShown((n) => Math.max(n, at + 1));
    setTimeout(() => document.getElementById(`shop-${focusId.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }, [focusId]);
  return (
    <>
      <ul className="cards">{rows.slice(0, shown).map((r) => <ShopCard key={r.id} r={r} basket={basket} onRated={onRated} />)}</ul>
      {rows.length > shown && <button type="button" className="more" onClick={() => setShown(shown + STEP)}>더 보기</button>}
    </>
  );
}
