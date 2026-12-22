"use client";
// 같이 먹기 탭: 하는 방법, 담은 후보, 내가 만든 모임 링크
import { useEffect, useState } from "react";
import { loadParties } from "../lib/basket";

export default function Together({ basket, onFind }) {
  const [parties, setParties] = useState([]);
  useEffect(() => { setParties(loadParties()); }, [basket.shops]); // 링크를 만들면 후보가 비워지므로 그때 다시 읽는다

  return (
    <>
      <section className="card together">
        <h2>친구와 투표로 고르기</h2>
        <ol>
          <li>추천 탭에서 마음에 드는 가게의 <b>같이 먹기 후보</b>를 눌러요. (2~6곳)</li>
          <li>화면 아래에서 <b>초대 링크 만들기</b>를 누르고 친구에게 보내요.</li>
          <li>친구는 가입 없이 별명만 쓰고 투표해요. 싫어요가 적은 곳이 1위예요.</li>
        </ol>
        <p className="meta">{basket.shops.length ? `지금 ${basket.shops.length}곳 담았어요: ${basket.shops.map((s) => s.name).join(", ")}` : "아직 담은 가게가 없어요."}</p>
        <button className="on" onClick={onFind}>가게 고르러 가기</button>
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
