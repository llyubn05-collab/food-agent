"use client";
// 같이 먹기 탭: 하는 방법, 담은 후보, 내가 만든 모임 링크
import { useEffect, useState } from "react";
import { Bob } from "./Icons";
import { MAX_SHOPS, loadParties } from "../lib/basket";

export default function Together({ basket, onFind }) {
  const [parties, setParties] = useState([]);
  useEffect(() => { setParties(loadParties()); }, [basket.shops]); // 링크를 만들면 후보가 비워지므로 그때 다시 읽는다

  return (
    <>
      <div className="pagehead"><h1>같이 먹기</h1></div>
      <section className="card together">
        <Bob width={120} mood="joy" />
        <h2>친구와 투표로 골라요</h2>
        <ol>
          <li>가게 카드의 <b>담기</b>를 눌러 최대 {MAX_SHOPS}곳까지 담기 (2곳부터)</li>
          <li>초대 링크 보내기</li>
          <li>친구는 별명만 쓰고 투표</li>
        </ol>
        <button type="button" className="main wide" onClick={onFind}>{basket.shops.length ? `${basket.shops.length}곳 담음 · 더 고르기` : "가게 고르러 가기"}</button>
      </section>

      {parties.length > 0 && (
        <section className="card together">
          <h2>내가 만든 모임</h2>
          <ul className="log">
            {parties.map((p) => (
              <li key={p.id}>
                <span>{p.day.slice(5).replace("-", "/")}</span>
                <b>{p.title}</b>
                <a href={`/party/${p.id}`}>투표 보기</a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
