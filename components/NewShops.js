"use client";
// 새로 생긴 가게: 최근 한 달 안에 영업 신고를 한 가게를 최근 순으로 보여 준다
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { addMyScore } from "../lib/scores";
import { getUserId } from "../lib/user";
import ShopCard from "./ShopCard";

const DATA_UNTIL = "2026-12-18"; // 지금 DB에 들어 있는 가장 최근 영업 신고일
const since = new Date(new Date(DATA_UNTIL).getTime() - 30 * 86400000).toISOString().slice(0, 10);

export default function NewShops({ basket }) {
  const [noBar, setNoBar] = useState(false);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0); // 평가나 확인을 남기면 다시 불러온다

  useEffect(() => {
    let live = true; // 조건을 빨리 바꿀 때 늦게 온 예전 결과를 버린다
    let q = supabase.from("restaurants")
      .select("id,name,category,category_sub,road_address,lat,lon,opened_on,good_price,good_price_menu,good_price_won,is_bar")
      .gte("opened_on", since)
      .order("opened_on", { ascending: false })
      .limit(200);
    if (noBar) q = q.eq("is_bar", false);
    q.then(async ({ data, error }) => {
      const rows = await addMyScore(supabase, data, getUserId());
      if (!live) return;
      setError(error?.message ?? "");
      setRows(rows);
    });
    return () => { live = false; };
  }, [noBar, version]);

  return (
    <>
      <section className="controls">
        <div className="row">
          <b>최근 한 달</b>
          <label className="check"><input type="checkbox" checked={noBar} onChange={(e) => setNoBar(e.target.checked)} /> 술집 빼기</label>
        </div>
      </section>
      <p className="count">{rows ? `관악구 전체 ${rows.length}곳` : "찾는 중..."} · 12월 18일까지의 데이터</p>
      {error && <p className="error">{error}</p>}
      <ul className="cards">{rows?.map((r) => <ShopCard key={r.id} r={r} basket={basket} onRated={() => setVersion((v) => v + 1)} />)}</ul>
    </>
  );
}
