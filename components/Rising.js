"use client";
// 역 주변에서 최근 7일 검색량이 늘어난 가게. 없으면 숨긴다
import { useEffect, useState } from "react";
import { Dish } from "./Icons";
import { useShopInfo } from "../lib/shopinfo";

export default function Rising({ place, onPick }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let live = true;
    setItems([]);
    fetch(`/api/rising?place=${encodeURIComponent(place)}`).then((r) => r.json()).then((d) => live && setItems(d.items ?? [])).catch(() => {});
    return () => { live = false; };
  }, [place]);
  const info = useShopInfo(items.map((r) => r.id));
  const shown = items.filter((r) => info?.[r.id] !== null); // 네이버지도에 없는 곳은 뺀다
  if (!info || !shown.length) return null;
  return (
    <section className="trend popular">
      <h2>{place}에서 요즘 검색이 늘어난 가게</h2>
      <ol>
        {shown.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => onPick(r)}>
              <Dish category={r.category} size={44} />
              <span><b>{info[r.id]?.name ?? r.name}</b><span className="meta">{info[r.id]?.category || r.category} · <span className="up">{r.up}% 늘었어요</span></span></span>
            </button>
          </li>
        ))}
      </ol>
      <p className="credit">네이버 데이터랩 · 최근 7일과 그 앞 4주 비교 · 이름이 같은 다른 검색이 섞일 수 있어요</p>
    </section>
  );
}
