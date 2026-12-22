"use client";
// 내 취향 고르기: 음식, 카페, 중요한 점 모두 누른 순서가 순위가 된다
import { useState } from "react";
import Sheet from "./Sheet";
import { CAFES, FOODS, MATTERS } from "../lib/kinds";
import { savePrefs } from "../lib/prefs";
import { track } from "../lib/track";

export default function Prefs({ first, value, onSaved, onClose }) {
  const [p, setP] = useState({ foods: [], cafes: [], matters: [], ...value });
  const flip = (key, x) => setP({ ...p, [key]: p[key].includes(x) ? p[key].filter((y) => y !== x) : [...p[key], x] });
  const group = (key, all) => (
    <div className="chips">
      {all.map((x) => {
        const at = p[key].indexOf(x);
        return <button type="button" key={x} className={at >= 0 ? "on" : ""} aria-pressed={at >= 0} onClick={() => flip(key, x)}>{at >= 0 && <b className="dot">{at + 1}</b>}{x}</button>;
      })}
    </div>
  );
  async function save(e) {
    const box = e.target.closest("dialog");
    track("set_prefs", { food_count: p.foods.length });
    onSaved(p);
    await savePrefs(p);
    box.close();
  }
  return (
    <Sheet title={first ? "어떤 걸 좋아해요?" : "내 취향"} onClose={onClose}>
      <h3>좋아하는 음식 <span className="meta">좋아하는 순서대로</span></h3>
      {group("foods", Object.keys(FOODS).filter((f) => f !== "카페"))}
      <h3>좋아하는 카페 <span className="meta">중요한 순서대로</span></h3>
      {group("cafes", CAFES)}
      <h3>밥집에서 중요한 점 <span className="meta">중요한 순서대로</span></h3>
      {group("matters", MATTERS)}
      <button type="button" className="main wide" onClick={save}>{first && !p.foods.length && !p.cafes.length && !p.matters.length ? "건너뛰기" : "저장"}</button>
    </Sheet>
  );
}
