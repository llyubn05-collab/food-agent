"use client";
// 먹은 기록 남기기: 맛·비주얼·분위기·가격 1~5점 + 날짜 + 먹은 방식 + 1인 가격
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { getUserId, todayKST } from "../lib/user";

const SCORES = [["taste", "맛"], ["visual", "비주얼"], ["mood", "분위기"], ["price", "가격"]];

export default function RatingForm({ restaurantId, onDone }) {
  const [score, setScore] = useState({ taste: 3, visual: 3, mood: 3, price: 3 });
  const [won, setWon] = useState("");
  const [day, setDay] = useState(todayKST());
  const [mode, setMode] = useState("dine_in");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const { error } = await supabase.from("ratings").insert({
      restaurant_id: restaurantId,
      user_id: getUserId(),
      ...score,
      price_per_person: won ? Number(won) : null,
      eaten_on: day,
      mode,
    });
    setSaving(false);
    if (error) setError(error.message);
    else onDone();
  }

  return (
    <form className="rating" onSubmit={save}>
      {SCORES.map(([key, label]) => (
        <div key={key} className="scorerow">
          <span>{label}</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} className={score[key] === n ? "on" : ""}
              onClick={() => setScore({ ...score, [key]: n })}>{n}</button>
          ))}
        </div>
      ))}
      <div className="row">
        <label>먹은 날 <input type="date" value={day} max={todayKST()} required onChange={(e) => setDay(e.target.value)} /></label>
        <select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="먹은 방식">
          <option value="dine_in">매장</option>
          <option value="takeout">포장</option>
          <option value="delivery">배달</option>
        </select>
      </div>
      <input type="number" min="0" step="100" placeholder="내가 낸 돈(원), 리포트에 쓰여요" value={won} onChange={(e) => setWon(e.target.value)} />
      {error && <p className="error">{error}</p>}
      <button type="submit" className="on" disabled={saving}>{saving ? "저장 중..." : "저장"}</button>
    </form>
  );
}
