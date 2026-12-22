"use client";
// 배달·포장이 되는지 직접 확인한 사람이 알려 주는 버튼
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { KINDS } from "../lib/service";
import { getUserId } from "../lib/user";

export default function ServiceCheck({ shopId, onDone }) {
  const [mine, setMine] = useState({});
  const [error, setError] = useState("");

  async function tell(kind, ok) {
    const { error } = await supabase.rpc("check_shop", { my_id: getUserId(), shop_id: shopId, what: kind, is_ok: ok });
    setError(error?.message ?? "");
    if (error) return;
    setMine({ ...mine, [kind]: ok });
    onDone?.();
  }

  return (
    <div className="rating">
      <p className="meta">직접 주문해 봤거나 가게에 확인한 것만 알려 주세요.</p>
      {KINDS.map(([kind, label]) => (
        <div key={kind} className="scorerow">
          <span>{label}</span>
          <button type="button" className={mine[kind] === true ? "on" : ""} onClick={() => tell(kind, true)}>돼요</button>
          <button type="button" className={mine[kind] === false ? "on" : ""} onClick={() => tell(kind, false)}>안 돼요</button>
        </div>
      ))}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
