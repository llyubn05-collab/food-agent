"use client";
// 네이버 이미지 검색 결과를 네이버가 준 순서 그대로 보여 준다 (저장하지 않는다). 없으면 업종 그림을 보여 준다
import { useEffect, useRef, useState } from "react";
import { naverImage, shopQuery } from "../lib/links";
import { Dish } from "./Icons";

export default function Photos({ r, onInfo }) {
  const box = useRef(null);
  const [items, setItems] = useState(null);
  const [query, setQuery] = useState(shopQuery(r)); // 사진을 찾은 검색어
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_BLOG_INLINE) return setItems([]);
    // 카드가 화면 가까이 왔을 때만 부른다 (하루 호출 한도 절약)
    let live = true;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      fetch(`/api/photo?id=${r.id}`).then((x) => x.json()).then((d) => { if (live) { setItems(d.items ?? []); if (d.query) setQuery(d.query); onInfo?.(d); } }).catch(() => live && setItems([]));
    }, { rootMargin: "300px" });
    seen.observe(box.current);
    return () => { live = false; seen.disconnect(); };
  }, [r.id]);

  const drop = (link) => setItems((old) => old.filter((x) => x.link !== link)); // 원본이 사라져 안 열리는 사진은 뺀다
  if (items?.length === 0) return <div className="nophoto"><Dish category={r.category_sub || r.category} size={84} /></div>;
  return (
    <div ref={box} className="photos">
      <div className="strip">
        {items ? items.map((p) => (
          <a key={p.link} href={p.link} target="_blank" rel="noreferrer">
            <img src={p.thumbnail} alt={`${r.name} 검색 사진`} loading="lazy" referrerPolicy="no-referrer" onError={() => drop(p.link)} />
          </a>
        )) : [1, 2, 3].map((n) => <span key={n} className="blank" />)}
      </div>
      {items && <a className="credit" href={naverImage(query)} target="_blank" rel="noreferrer">네이버 이미지 검색 결과</a>}
    </div>
  );
}
