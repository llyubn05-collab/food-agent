"use client";
// 가게 카드 하나 (AI 추천, 근처 목록에서 같이 쓴다)
import { useRef, useState } from "react";
import BlogPosts from "./BlogPosts";
import Photos from "./Photos";
import RatingForm from "./RatingForm";
import Sheet from "./Sheet";
import { CheckIcon, FaceIcon, PenIcon, PinIcon, PlusIcon, StarIcon } from "./Icons";
import { track } from "../lib/track";
import { pickShop, verdictText } from "../lib/notes";
import { MAX_SHOPS } from "../lib/basket";
import { labelOf } from "../lib/kinds";
import { mapLink, naverBlog, shopName, shopQuery } from "../lib/links";
import { useShopInfo, useShopPhotos } from "../lib/shopinfo";

export default function ShopCard({ r, basket, onRated, from = "list", reason, showNew, isNew }) {
  const [open, setOpen] = useState(""); // 열린 창: rate(평가) / blog(블로그)
  const all = useShopInfo([r.id]); // 네이버에 등록된 이름과 업종
  const info = all?.[r.id];
  const card = useRef(null);
  const photos = useShopPhotos(card, info?.ticket);
  const waiting = showNew && info === null; // 영업 신고는 했지만 네이버에는 아직 없는 가게
  const name = info?.name || r.map_name || shopName(r.name);
  const label = labelOf(r, info);
  const picked = basket?.has(r.id);
  const inline = process.env.NEXT_PUBLIC_BLOG_INLINE;
  const openBlog = () => track("open_blog", { from });

  return (
    <li ref={card} className={`card${picked ? " picked-card" : ""}`} id={from === "ai" ? undefined : `shop-${r.id}`}>
      <Photos name={name} label={label} shop={r} photos={info?.ticket ? photos : all && []} />
      <div className="top">
        <h3>{name}</h3>
        {r.n_ratings > 0 && <span className="star"><StarIcon />{Number(r.overall).toFixed(1)}<small>{r.n_ratings}명</small></span>}
      </div>
      <p className="meta">{label}{r.distance_m != null && ` · ${r.distance_m}m`}{r.years_open >= 5 && ` · ${Math.floor(r.years_open)}년째`}</p>
      {isNew && <p className="newshop">{waiting ? "새로 생긴 가게예요. 문을 열었는지 확인하고 방문해 보세요!" : "새로 생긴 가게예요. 한번 방문해 보세요!"}</p>}
      {waiting && (
        <>
          <div className="badges"><span className="badge">아직 네이버에 등록되지 않음</span></div>
          <p className="meta">{r.road_address?.replace("서울특별시 ", "")} · {r.opened_on?.slice(5).replace("-", "/")} 영업 신고</p>
        </>
      )}
      {reason && <p className="reason">{reason}</p>}
      {r.my_memo && <p className="reason meta"><b>내 메모</b> {r.my_memo}</p>}
      {(r.good_price || r.is_bar || r.my_verdict != null || r.my_score != null) && (
        <div className="badges">
          {r.my_verdict != null && <span className="badge good mood"><FaceIcon value={r.my_verdict} size={22} />{verdictText(r.my_verdict)}</span>}
          {r.good_price && <span className="badge good">{r.good_price_menu} {r.good_price_won?.toLocaleString()}원</span>}
          {r.is_bar && <span className="badge">술집</span>}
          {r.my_score != null && <span className="badge">내 점수 {r.my_score}</span>}
        </div>
      )}

      <div className="actions">
        <a className="btn main" href={mapLink(r)} target="_blank" rel="noreferrer" onClick={() => { track("open_map", { from }); pickShop(r.id); }}><PinIcon />지도</a>
        {inline
          ? <button type="button" onClick={() => { openBlog(); setOpen("blog"); }}><PenIcon />블로그</button>
          : <a className="btn" href={naverBlog(shopQuery({ ...r, name }))} target="_blank" rel="noreferrer" onClick={openBlog}><PenIcon />블로그</a>}
        <button type="button" className={r.my_verdict != null ? "on" : ""} aria-label={`${name} 또가자 기록`} onClick={() => setOpen("rate")}><FaceIcon value={r.my_verdict ?? "hi"} />{r.my_verdict != null ? verdictText(r.my_verdict) : "다녀왔어요"}</button>
        {basket && (
          <button type="button" className={picked ? "on" : "add"} aria-pressed={picked} aria-label={`${name} 같이 먹기 후보`}
            disabled={basket.full && !picked} onClick={() => { if (!picked) track("add_shop", { from, shop_count: basket.shops.length + 1 }); basket.toggle({ id: r.id, name }); }}>{picked ? <><CheckIcon />담았어요</> : <><PlusIcon />{basket.full ? `${MAX_SHOPS}곳 다 참` : "담기"}</>}</button>
        )}
      </div>

      {open === "blog" && <Sheet title={name} onClose={() => setOpen("")}><BlogPosts r={{ ...r, name }} /></Sheet>}
      {open === "rate" && <Sheet title={name} onClose={() => setOpen("")}><RatingForm shop={r} onDone={() => { setOpen(""); onRated?.(); }} /></Sheet>}
    </li>
  );
}
