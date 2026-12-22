"use client";
// 사장님이 네이버에 올린 사진이나 블로그 사진을 크게 보여 준다. 없으면 업종 그림을 보여 준다
// 작은 미리 보기를 먼저 깔고 원본이 다 오면 덮는다. 원본이 안 열리면 미리 보기로 남는다
import { useState } from "react";
import { naverImage, shopQuery } from "../lib/links";
import { Dish } from "./Icons";

const secure = (url) => url.replace(/^http:/, "https:");
// 원본은 한 장에 6MB가 넘기도 해서 가로 1500픽셀로 줄인 것을 먼저 부른다. 안 되면 원본을 부른다
const bigUrl = (url) => (/\/\/ldb-phinf\.pstatic\.net\/[^?]+$/.test(url) ? `${secure(url)}?type=w1500` : secure(url));

export default function Photos({ name, label, photos, shop }) {
  const [gone, setGone] = useState([]); // 미리 보기도 안 열리는 사진
  if (!photos) return <div className="photos"><div className="strip"><span className="blank" /></div></div>;
  const items = photos.filter((p) => !gone.includes(p.link));
  if (!items.length) return <div className="nophoto"><Dish category={label} size={84} /></div>;
  return (
    <div className="photos">
      <div className="strip">
        {items.map((p, i) => (
          <a key={p.link} href={p.link} target="_blank" rel="noreferrer">
            <img src={p.thumbnail} alt={i ? "" : `${name} 사진`} loading="lazy" referrerPolicy="no-referrer" onError={() => setGone((old) => [...old, p.link])} />
            <img className="full" src={bigUrl(p.link)} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={(e) => { const url = secure(p.link); if (e.currentTarget.src.includes("?type=")) e.currentTarget.src = url; else e.currentTarget.remove(); }} />
          </a>
        ))}
      </div>
      <a className="credit" href={naverImage(shopQuery({ ...shop, name }))} target="_blank" rel="noreferrer">{items[0].review ? "네이버 블로그 사진 · 이미지 검색" : "네이버 이미지 검색"}</a>
    </div>
  );
}
