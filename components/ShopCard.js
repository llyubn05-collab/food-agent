"use client";
// 식당 특징 카드 하나 (추천 목록, 이름 검색, 새로 생긴 가게에서 같이 쓴다)
import { useState } from "react";
import BlogPosts from "./BlogPosts";
import RatingForm from "./RatingForm";
import ServiceCheck from "./ServiceCheck";
import { KINDS, serviceText } from "../lib/service";
import { cleanAddress, naverBlog, naverMap, naverShop, shopQuery } from "../lib/links";

// 2026-12-18 → 12월 18일
const dayText = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

export default function ShopCard({ r, delivery, basket, onRated }) {
  const address = cleanAddress(r.road_address);
  const [open, setOpen] = useState(""); // 펼친 칸: rate(평가) / service(배달·포장) / blog(블로그)
  const flip = (name) => setOpen(open === name ? "" : name);
  const service = KINDS.map(([kind, label]) => serviceText(label, r[kind])).filter(Boolean);
  const [copied, setCopied] = useState(false);

  async function copyName() {
    try {
      await navigator.clipboard.writeText(r.name);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <li className="card">
      <div className="top">
        <h2>{r.name}</h2>
        {r.distance_m != null && <span className="dist">{r.distance_m}m</span>}
      </div>
      <p className="meta">{r.category_sub || r.category} · {r.road_address?.replace("서울특별시 관악구 ", "")}</p>

      <div className="badges">
        {r.opened_on && <span className="badge new">{dayText(r.opened_on)} 영업 신고</span>}
        {r.good_price && <span className="badge good">착한가격 {r.good_price_menu} {r.good_price_won?.toLocaleString()}원</span>}
        {r.years_open >= 5 && <span className="badge">영업 {Math.floor(r.years_open)}년째</span>}
        {!r.opened_on && r.years_open < 1 && <span className="badge new">새로 생김</span>}
        {r.is_bar && <span className="badge">술집</span>}
        {service.map((s) => <span key={s.text} className={`badge ${s.state === "yes" ? "good" : ""}`}>{s.text}</span>)}
        {!service.length && <span className="badge unknown">배달·포장 미확인</span>}
      </div>

      {r.expected != null && (
        <p className="score">내 예상 점수 <b>{r.expected}</b>{r.my_visits > 0 && ` · ${r.my_visits}번 가 봤어요`}</p>
      )}
      {r.my_count > 0 && <p className="score">내 점수 <b>{r.my_score}</b></p>}
      {r.n_ratings > 0 && (
        <p className="score">
          모두의 점수 <b>{r.overall}</b> (평가 {r.n_ratings}개) · 맛 {r.taste} · 비주얼 {r.visual} · 분위기 {r.mood} · 가격 {r.price}
          {r.price_per_person && ` · 1인 ${Number(r.price_per_person).toLocaleString()}원`}
        </p>
      )}

      <div className="actions">
        <a href={naverShop(r)} target="_blank" rel="noreferrer">네이버지도</a>
        {process.env.NEXT_PUBLIC_BLOG_INLINE
          ? <button onClick={() => flip("blog")}>블로그 후기</button>
          : <a className="blog" href={naverBlog(shopQuery(r))} target="_blank" rel="noreferrer">블로그 후기</a>}
        {address && <a className="blog" href={naverMap(address)} target="_blank" rel="noreferrer">건물 위치</a>}
        {delivery && <button onClick={copyName}>{copied ? "복사했어요" : "이름 복사"}</button>}
        {basket && (
          <button className={basket.has(r.id) ? "on" : ""} disabled={basket.full && !basket.has(r.id)} onClick={() => basket.toggle(r)}>
            {basket.has(r.id) ? "후보에 담음" : "같이 먹기 후보"}
          </button>
        )}
        <button onClick={() => flip("service")}>배달·포장 알려주기</button>
        <button onClick={() => flip("rate")}>평가하기</button>
      </div>

      {open === "blog" && <BlogPosts r={r} />}
      {open === "service" && <ServiceCheck shopId={r.id} onDone={onRated} />}
      {open === "rate" && <RatingForm restaurantId={r.id} onDone={() => { setOpen(""); onRated?.(); }} />}
      <p className="source">영업 신고일 기준 · 출처: 서울시, 소상공인시장진흥공단, 행정안전부</p>
    </li>
  );
}
