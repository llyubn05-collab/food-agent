"use client";
// 20대가 최근 7일 동안 네이버에서 많이 찾은 메뉴 순위. 누르면 그 메뉴를 파는 가까운 가게를 찾는다
import { useEffect, useState } from "react";
import { Dish } from "./Icons";

export default function Trend({ picked, onPick }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    fetch("/api/trend").then((r) => r.json()).then((d) => setItems(d.items ?? [])).catch(() => {});
  }, []);
  if (!items.length) return null; // 데이터를 못 받으면 칸을 통째로 숨긴다
  return (
    <section className="trend">
      <h2>요즘 20대가 많이 찾는 메뉴</h2>
      <ol>
        {items.map((m, i) => (
          <li key={m.name}>
            <button type="button" className={picked === m.name ? "on" : ""} aria-pressed={picked === m.name} onClick={() => onPick(m.name)}>
              <span className="round"><Dish category={m.name} size={48} /><b>{i + 1}</b></span>
              <span>{m.name}                {m.move !== 0 && <span className={m.move > 0 ? "up" : "down"} aria-label={`지난주보다 ${Math.abs(m.move)}계단 ${m.move > 0 ? "오름" : "내림"}`}>{" "}{m.move > 0 ? "▲" : "▼"}{Math.abs(m.move)}</span>}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="credit">네이버 데이터랩 · 최근 7일</p>
    </section>
  );
}
