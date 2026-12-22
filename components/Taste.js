"use client";
// 내 취향: 평점에서 계산한 업종별 취향 점수 (DB 함수 my_taste)
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { MIN_RATINGS } from "../lib/taste";

export default function Taste({ userId }) {
  const [t, setT] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    supabase.rpc("my_taste", { my_id: userId }).then(({ data, error }) => { setT(data); setError(error?.message ?? ""); });
  }, [userId]);

  if (error) return <p className="error">{error}</p>;
  if (!t) return null;
  const left = MIN_RATINGS - t.n;
  return (
    <section className="card report">
      <h2>업종별 취향</h2>
      <p className="meta">
        {left > 0
          ? `지금까지 ${t.n}개 기록했어요. ${left}개 더 남기면 추천에 반영돼요.`
          : `${t.n}개 기록으로 계산했어요. 추천 화면에서 "내 취향 순"을 고를 수 있어요.`}
      </p>
      {left <= 0 && (
        <>
          {t.categories.map((c) => (
            <div key={c.cat} className="bar tastebar">
              <span>{c.cat}</span>
              <span>평균 {c.average}점 · {c.n}번</span>
              <b className={c.pref > 0 ? "plus" : ""}>{c.pref > 0 ? "+" : ""}{c.pref}</b>
            </div>
          ))}
          <p className="meta">내 전체 평균({t.mean}점)보다 높으면 +예요. 기록이 적은 업종은 0에 가깝게 잡아요.</p>
        </>
      )}
    </section>
  );
}
