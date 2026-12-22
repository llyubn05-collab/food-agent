"use client";
// 초대 링크로 들어오는 화면: 후보마다 좋아요/괜찮아요/싫어요 투표 → 모두의 결과
import { labelOf } from "../../../lib/kinds";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";
import { mapLink, naverBlog, shopQuery } from "../../../lib/links";
import { Bob, Dish, FaceIcon, PenIcon, PinIcon } from "../../../components/Icons";
import { track } from "../../../lib/track";
import { useShopInfo } from "../../../lib/shopinfo";
import { getUserId } from "../../../lib/user";

const CHOICES = [[1, "좋아요"], [0, "괜찮아요"], [-1, "싫어요"]];

export default function Party() {
  const { code } = useParams();
  const [data, setData] = useState(undefined); // undefined=불러오는 중, null=없는 모임
  const [name, setName] = useState("");
  const [votes, setVotes] = useState({});
  const [order, setOrder] = useState([]); // 투표 중에 카드가 움직이지 않게 처음 순서를 기억한다
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const info = useShopInfo(order); // 네이버에 등록된 이름과 업종

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("party_view", { pid: code, my_id: getUserId() });
    if (error) {
      setError(error.code === "22P02" ? "" : error.message); // 22P02: 링크의 번호 형식이 틀림
      return setData((old) => old ?? null);
    }
    setError("");
    setData(data);
    return data;
  }, [code]);

  useEffect(() => {
    load().then((d) => { // 전에 투표한 적이 있으면 그 내용을 채워 둔다
      if (!d) return;
      setOrder([...d.shops].sort((a, b) => a.id - b.id).map((s) => s.id));
      setName(d.my_name ?? "");
      setVotes(Object.fromEntries(d.shops.filter((s) => s.mine != null).map((s) => [s.id, s.mine])));
    });
    const timer = setInterval(() => { if (!document.hidden) load(); }, 10000); // 친구의 표를 10초마다 확인
    return () => clearInterval(timer);
  }, [load]);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.rpc("vote_party", { pid: code, my_id: getUserId(), my_name: name, votes });
    if (error) setError(error.message);
    else { setSaved(true); track("vote_party"); await load(); }
    setSaving(false);
  }

  if (data === undefined) return <main><p className="count">불러오는 중...</p></main>;
  if (!data) return <main className="party"><h1>모임을 찾을 수 없어요</h1><p>{error || "링크가 잘리지 않았는지 확인해 주세요."}</p><a href="/">첫 화면으로</a></main>;

  const best = data.shops[0]; // DB가 이미 순위대로 정렬해서 준다
  const tied = data.shops.filter((s) => s.no === best.no && s.yes === best.yes);
  const byId = Object.fromEntries(data.shops.map((s) => [s.id, s]));
  const done = data.shops.every((s) => votes[s.id] != null);

  return (
    <main className="party">
      <header>
        <h1>{data.title}</h1>
        <p className="sub">{data.voters.length ? `${data.voters.length}명이 투표했어요 · ${data.voters.join(", ")}` : "아직 아무도 투표하지 않았어요"}</p>
      </header>

      {data.voters.length > 0 && (
        <section className="result">
          <Bob width={92} mood="joy" />
          <div>
            <p>{tied.length > 1 ? "지금 공동 1등" : "지금 1등"}</p>
            <p className="big">{tied.map((s) => info?.[s.id]?.name ?? s.name).join(", ")}</p>
            <p>싫어요 {best.no} · 좋아요 {best.yes}</p>
          </div>
        </section>
      )}

      <form onSubmit={save}>
        <ul className="cards">
          {order.map((id) => byId[id]).filter(Boolean).map((s) => (
            <li key={s.id} className="card">
              <div className="shophead">
                <Dish category={s.category_sub || s.category} size={56} />
                <div><h3>{info?.[s.id]?.name ?? s.name}</h3><p className="meta">{labelOf(s, info?.[s.id])}</p></div>
              </div>
              <div className="badges">
                {s.good_price && <span className="badge good">{s.good_price_menu} {s.good_price_won?.toLocaleString()}원</span>}
                {s.is_bar && <span className="badge">술집</span>}
              </div>
              {data.open && (
                <div className="row vote" role="group" aria-label={`${s.name} 투표`}>
                  {CHOICES.map(([value, label]) => (
                    <button type="button" key={value} className={votes[s.id] === value ? "on" : ""} aria-pressed={votes[s.id] === value}
                      onClick={() => { setVotes({ ...votes, [s.id]: value }); setSaved(false); }}><FaceIcon value={value} />{label}</button>
                  ))}
                </div>
              )}
              <p className="score">좋아요 {s.yes} · 괜찮아요 {s.ok} · 싫어요 {s.no}</p>
              <div className="actions">
                <a className="btn" href={mapLink(s)} onClick={() => track("open_map", { from: "party" })} target="_blank" rel="noreferrer"><PinIcon />지도</a>
                <a className="btn" href={naverBlog(shopQuery(s))} onClick={() => track("open_blog", { from: "party" })} target="_blank" rel="noreferrer"><PenIcon />블로그</a>
              </div>
            </li>
          ))}
        </ul>
        {error && <p className="error">{error}</p>}
        {data.open ? (
          <div className="row find">
            <input value={name} maxLength={12} required onChange={(e) => { setName(e.target.value); setSaved(false); }} placeholder="별명 (12자까지)" aria-label="별명" />
            <button type="submit" className="main" disabled={!done || !name.trim() || saving}>
              {saving ? "저장 중..." : saved ? "투표했어요" : done ? "투표하기" : "모든 가게를 골라 주세요"}
            </button>
          </div>
        ) : <p className="count">투표가 끝난 모임이에요. (만든 지 7일)</p>}
      </form>
      <p className="source">별명과 투표는 이 링크를 아는 사람만 볼 수 있어요.</p>
      <a className="btn wide" href="/">나도 오늘 뭐 먹을지 고르기</a>
    </main>
  );
}
