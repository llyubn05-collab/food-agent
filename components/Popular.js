"use client";
// 오늘 나 말고 다른 사람들이 고른 곳 (지도 열기, 후보 담기, 또가자). 아무도 없으면 숨긴다
import { labelOf } from "../lib/kinds";
import { useEffect, useState } from "react";
import { Dish } from "./Icons";
import { useShopInfo } from "../lib/shopinfo";
import { supabase } from "../lib/supabase";
import { getUserId } from "../lib/user";

export default function Popular({ onPick }) {
  const [rows, setRows] = useState([]);
  useEffect(() => { supabase.rpc("popular_today", { my_id: getUserId() }).then(({ data }) => setRows(data ?? [])); }, []);
  const info = useShopInfo(rows.map((r) => r.id));
  const shown = rows.filter((r) => info?.[r.id]); // 네이버지도에서 확인된 곳만
  if (!shown.length) return null;
  return (
    <section className="trend popular">
      <h2>오늘 다른 사람들이 고른 곳</h2>
      <ol>
        {shown.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => onPick(r)}>
              <Dish category={r.category_sub || r.category} size={44} />
              <span><b>{info?.[r.id]?.name ?? r.name}</b><span className="meta">{labelOf(r, info?.[r.id])} · {r.people}명</span></span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
