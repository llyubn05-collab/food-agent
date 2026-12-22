"use client";
// 가게 카드 하나 (AI 추천, 근처 목록, 새 가게에서 같이 쓴다)
import { useState } from "react";
import BlogPosts from "./BlogPosts";
import Photos from "./Photos";
import RatingForm from "./RatingForm";
import Sheet from "./Sheet";
import { CheckIcon, FaceIcon, PenIcon, PinIcon, PlusIcon, StarIcon } from "./Icons";
import { track } from "../lib/track";
import { pickShop, verdictText } from "../lib/notes";
import { mapLink, naverBlog, shopQuery } from "../lib/links";

export default function ShopCard({ r, basket, onRated, from = "list", reason }) {
  const [open, setOpen] = useState(""); // 열린 창: rate(평가) / blog(블로그)
  const [info, setInfo] = useState({}); // 네이버에 등록된 이름과 업종 (저장하지 않는다)
  const name = info.name ?? r.map_name ?? r.name;
  const label = info.category || r.map_category || r.category_sub || r.category;
  const picked = basket?.has(r.id);
  const inline = process.env.NEXT_PUBLIC_BLOG_INLINE;
  const openBlog = () => track("open_blog", { from });

  return (
    <li className="card" id={from === "ai" ? undefined : `shop-${r.id}`}>
      <Photos r={r} onInfo={setInfo} />
      <div className="top">
        <h3>{name}</h3>
        {r.n_ratings > 0 && <span className="star"><StarIcon />{r.overall}</span>}
      </div>
      <p className="meta">{label}{r.distance_m != null && ` · ${r.distance_m}m`}{r.years_open >= 5 && ` · ${Math.floor(r.years_open)}년째`}</p>
      {info.missing && <p className="meta">네이버지도에서 찾지 못한 곳이에요. 문을 닫았을 수 있어요.</p>}
      {reason && <p className="reason">{reason}</p>}
      {r.my_memo && <p className="reason meta">{r.my_memo}</p>}
      {(r.good_price || r.is_bar || r.my_verdict != null || r.my_score != null) && (
        <div className="badges">
          {r.my_verdict != null && <span className="badge good">{verdictText(r.my_verdict)}</span>}
          {r.good_price && <span className="badge good">{r.good_price_menu} {r.good_price_won?.toLocaleString()}원</span>}
          {r.is_bar && <span className="badge">술집</span>}
          {r.my_score != null && <span className="badge">내 점수 {r.my_score}</span>}
        </div>
      )}

      <div className="actions">
        <a className="btn main" href={mapLink(r)} target="_blank" rel="noreferrer" onClick={() => { track("open_map", { from }); pickShop(r.id); }}><PinIcon />지도</a>
        {inline
          ? <button type="button" onClick={() => { openBlog(); setOpen("blog"); }}><PenIcon />블로그</button>
          : <a className="btn" href={naverBlog(shopQuery(r))} target="_blank" rel="noreferrer" onClick={openBlog}><PenIcon />블로그</a>}
        <button type="button" className={`icon${r.my_verdict != null ? " on" : ""}`} aria-label={`${name} 또가자 기록`} title="또가자 기록" onClick={() => setOpen("rate")}><FaceIcon value={r.my_verdict ?? 1} /></button>
        {basket && (
          <button type="button" className={`icon${picked ? " on" : ""}`} aria-pressed={picked} aria-label={`${name} 같이 먹기 후보`} title="같이 먹기 후보"
            disabled={basket.full && !picked} onClick={() => basket.toggle(r)}>{picked ? <CheckIcon /> : <PlusIcon />}</button>
        )}
      </div>

      {open === "blog" && <Sheet title={name} onClose={() => setOpen("")}><BlogPosts r={r} /></Sheet>}
      {open === "rate" && <Sheet title={name} onClose={() => setOpen("")}><RatingForm shop={r} onDone={() => { setOpen(""); onRated?.(); }} /></Sheet>}
    </li>
  );
}
