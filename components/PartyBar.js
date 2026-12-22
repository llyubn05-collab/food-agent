"use client";
// 화면 아래 고정 막대: 담은 후보로 초대 링크를 만들어 친구에게 보낸다
import { useState } from "react";
import { CloseIcon } from "./Icons";
import { saveParty } from "../lib/basket";
import { supabase } from "../lib/supabase";
import { track } from "../lib/track";
import { todayKST } from "../lib/user";

export default function PartyBar({ basket }) {
  const [title, setTitle] = useState("오늘 뭐 먹지");
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { shops } = basket;
  if (!shops.length && !link) return null;

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setNote("");
    const { data, error } = await supabase.rpc("create_party", { party_title: title, shop_ids: shops.map((s) => s.id) });
    setBusy(false);
    if (error) return setNote(error.message);
    setLink(`${location.origin}/party/${data}`);
    track("create_party", { shop_count: shops.length });
    saveParty({ id: data, title, day: todayKST() });
    basket.clear();
  }

  // 휴대폰은 카카오톡 등으로 보내는 공유 창을, 공유 창이 없는 브라우저는 복사를 쓴다
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title, text: `[${title}] 어디서 먹을지 투표해 줘`, url: link });
      else {
        await navigator.clipboard.writeText(link);
        setNote("링크를 복사했어요. 친구에게 붙여 넣어 보내세요.");
      }
    } catch (err) {
      if (err.name !== "AbortError") setNote("공유가 막혔어요. 투표 화면을 열어 주소를 복사해 주세요.");
    }
  }

  return (
    <aside className="partybar" aria-label="같이 먹기">
      {link && !shops.length ? (
        <div className="row">
          <b>초대 링크</b>
          <button className="main" onClick={share}>링크 보내기</button>
          <a href={link}>나도 투표하기</a>
          <button type="button" className="icon" aria-label="닫기" onClick={() => { setLink(""); setNote(""); }}><CloseIcon /></button>
        </div>
      ) : (
        <form className="row" onSubmit={create}>
          <span className="picked">
            {shops.map((s) => (
              <button type="button" key={s.id} onClick={() => basket.toggle(s)} aria-label={`${s.name} 빼기`}>{s.name} ×</button>
            ))}
          </span>
          <input value={title} maxLength={30} required onChange={(e) => setTitle(e.target.value)} aria-label="모임 이름" />
          <button type="submit" className="main" disabled={busy || shops.length < 2}>
            {shops.length < 2 ? "한 곳 더 담아 주세요" : busy ? "만드는 중..." : `${shops.length}곳으로 초대 링크 만들기`}
          </button>
        </form>
      )}
      {note && <p className="meta">{note}</p>}
    </aside>
  );
}
