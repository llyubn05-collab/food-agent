"use client";
// 새로 생긴 가게: 최근 두 달 안에 영업 신고를 한 가게를 최근 순으로 보여 준다
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { isGhost } from "../lib/ghost";
import { addMyScore } from "../lib/scores";
import { getUserId } from "../lib/user";
import ShopList from "./ShopList";

const DATA_UNTIL = "2026-12-18"; // 지금 DB에 들어 있는 가장 최근 영업 신고일
const since = new Date(new Date(DATA_UNTIL).getTime() - 61 * 86400000).toISOString().slice(0, 10);

// 한 층에 세 곳 이상이 한꺼번에 신고된 주소는 배달 전용 주방으로 보고 뺀다
const floor = (r) => r.road_address?.split("(")[0].trim();
const notKitchen = (rows) => {
  const count = {};
  rows?.forEach((r) => { count[floor(r)] = (count[floor(r)] ?? 0) + 1; });
  return rows?.filter((r) => count[floor(r)] < 3);
};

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
      const rows = await addMyScore(supabase, notKitchen(data)?.filter((r) => !isGhost(r)), getUserId());
      if (!live) return;
      setError(error?.message ?? "");
      setRows(rows);
    });
    return () => { live = false; };
  }, [noBar, version]);

  return (
    <>
      <div className="pagehead">
        <h1>새로 생긴 가게</h1>
        <label className="check"><input type="checkbox" checked={noBar} onChange={(e) => setNoBar(e.target.checked)} /> 술집 빼기</label>
      </div>
      <p className="sub">최근 두 달 안에 영업 신고를 한 곳이에요. 아직 문을 열지 않은 곳도 있을 수 있어요.</p>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <p className="meta">찾는 중...</p>}
      {rows && <ShopList strict showNew rows={rows} basket={basket} onRated={() => setVersion((v) => v + 1)} />}
    </>
  );
}
