"use client";
// 가게 기록: 또가자/쏘쏘/별로와 메모. 원하면 점수, 먹은 날, 낸 돈까지 남긴다
import { useState } from "react";
import { FaceIcon } from "./Icons";
import { VERDICTS, saveNote } from "../lib/notes";
import { supabase } from "../lib/supabase";
import { track } from "../lib/track";
import { getUserId, todayKST } from "../lib/user";

// 먹은 날이 기억나지 않을 때 넣는 날짜. DB는 날짜를 꼭 받아서, 월간 식비에 섞이지 않을 아주 옛날로 적는다
const NO_DAY = "1900-01-01";
const SCORES = [["taste", "맛"], ["visual", "비주얼"], ["mood", "분위기"], ["price", "가격"], ["service", "서비스"]];

export default function RatingForm({ shop, onDone }) {
  const [verdict, setVerdict] = useState(shop.my_verdict ?? shop.verdict ?? null);
  const [memo, setMemo] = useState(shop.my_memo ?? shop.memo ?? "");
  const [detail, setDetail] = useState(false); // 점수까지 남기기
  const [score, setScore] = useState({ taste: 3, visual: 3, mood: 3, price: 3 });
  const [won, setWon] = useState("");
  const [day, setDay] = useState(todayKST());
  const [forgot, setForgot] = useState(false); // 먹은 날이 기억나지 않음
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    let problem = null;
    if (verdict != null) problem = (await saveNote({ id: shop.id, name: shop.name, verdict, memo })).error;
    if (!problem && detail) {
      problem = (await supabase.from("ratings").insert({
        restaurant_id: shop.id, user_id: getUserId(), ...score, price_per_person: won && !forgot ? Number(won) : null, eaten_on: forgot ? NO_DAY : day,
      })).error;
    }
    setSaving(false);
    if (problem) return setError(problem.message);
    track("rate_shop", { verdict: verdict ?? "none", detail });
    onDone();
  }

  return (
    <form className="rating" onSubmit={save}>
      <div className="verdict" role="group" aria-label="어땠어요?">
        {VERDICTS.map(([value, label]) => (
          <button type="button" key={value} className={`mood${value}${verdict === value ? " on" : ""}`} aria-pressed={verdict === value} onClick={() => setVerdict(value)}><FaceIcon value={value} size={60} />{label}</button>
        ))}
      </div>
      <input value={memo} maxLength={200} onChange={(e) => setMemo(e.target.value)} placeholder="메모 (예: 창가 자리 좋음)" aria-label="메모" />
      {shop.id != null && (
        <button type="button" aria-expanded={detail} onClick={() => setDetail(!detail)}>{detail ? "점수 빼기" : "점수와 가격도 남기기"}</button>
      )}
      {detail && (
        <>
          {SCORES.map(([key, label]) => (
            <div key={key} className="scorerow" role="group" aria-label={label}>
              <span>{label}</span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" key={n} className={score[key] === n ? "on" : ""} aria-pressed={score[key] === n}
                  onClick={() => setScore({ ...score, [key]: n })}>{n}</button>
              ))}
            </div>
          ))}
          <div className="scorerow">
            <span>먹은 날</span>
            {!forgot && <input type="date" aria-label="먹은 날" value={day} max={todayKST()} required onChange={(e) => setDay(e.target.value)} />}
            <button type="button" className={forgot ? "on" : ""} aria-pressed={forgot} onClick={() => setForgot(!forgot)}>기억 안 나요</button>
          </div>
          {forgot && <p className="meta">점수만 저장하고 월간 식비에는 넣지 않아요.</p>}
          {!forgot && <input type="number" min="0" step="100" placeholder="내가 낸 돈(원)" aria-label="내가 낸 돈(원)" value={won} onChange={(e) => setWon(e.target.value)} />}
        </>
      )}
      {error && <p className="error">{error}</p>}
      <button type="submit" className="main wide" disabled={saving || (verdict == null && !detail)}>{saving ? "저장 중..." : "저장"}</button>
    </form>
  );
}
