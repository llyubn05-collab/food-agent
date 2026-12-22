"use client";
// 월간 리포트: DB 함수 monthly_report가 집계한 결과를 보여 준다
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Saved from "./Saved";
import Taste from "./Taste";
import { forgetPrefs } from "../lib/prefs";
import { getUserId, myLink, setUserId, todayKST } from "../lib/user";

const won = (n) => `${Number(n ?? 0).toLocaleString()}원`;
const shift = (month, n) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

export default function Report({ prefs, onPrefs }) {
  const [view, setView] = useState("saved"); // saved 저장한 곳 / month 월간 식비
  const thisMonth = todayKST().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [erased, setErased] = useState("");
  const [sure, setSure] = useState(false);
  const [version, setVersion] = useState(0); // 바뀌면 내 취향을 다시 계산한다
  const [userId, setUser] = useState(""); // 화면이 뜬 뒤에 읽는다 (서버에는 저장소가 없어서)
  useEffect(() => { setUser(getUserId()); }, []);

  const load = useCallback(async () => {
    setError("");
    const { data, error } = await supabase.rpc("monthly_report", { my_id: getUserId(), any_day: `${month}-01` });
    if (error) setError(error.message);
    else setData(data);
  }, [month]);
  useEffect(() => { load(); }, [load]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(myLink());
      setNote('복사했어요. 카카오톡 "나와의 채팅"처럼 나만 보는 곳에 보내 두고, 다른 기기에서 열어 보세요.');
    } catch {
      setNote("복사가 막혔어요. 브라우저의 클립보드 권한을 확인해 주세요.");
    }
  }
  async function deleteAll() {
    if (!sure) return setSure(true); // 되돌릴 수 없으니 한 번 더 누르게 한다
    const { error } = await supabase.rpc("delete_my_data", { my_id: getUserId() });
    setSure(false);
    setErased(error ? error.message : "내 기록을 모두 지웠어요.");
    if (!error) { forgetPrefs(); load(); setVersion(version + 1); }
  }
  function useCode(e) {
    e.preventDefault();
    if (setUserId(code)) { setCode(""); forgetPrefs(); location.reload(); }
    else setNote("링크가 잘린 것 같아요. 처음부터 끝까지 복사했는지 확인해 주세요.");
  }

  const max = Math.max(1, ...(data?.by_category ?? []).map((c) => c.won));
  const diff = data ? data.total - data.last_total : 0;

  return (
    <>
      <div className="pagehead">
        <h1>내 기록</h1>
        {view === "month" && <div className="month">
          <button onClick={() => setMonth(shift(month, -1))} aria-label="이전 달">‹</button>
          <b>{month.replace("-", "년 ")}월</b>
          <button onClick={() => setMonth(shift(month, 1))} disabled={month >= thisMonth} aria-label="다음 달">›</button>
        </div>}
      </div>
      <div className="seg" role="group" aria-label="기록 보기">
        <button type="button" className={view === "saved" ? "on" : ""} aria-pressed={view === "saved"} onClick={() => setView("saved")}>저장한 곳</button>
        <button type="button" className={view === "month" ? "on" : ""} aria-pressed={view === "month"} onClick={() => setView("month")}>월간 식비</button>
      </div>
      {view === "saved" && (
        <>
          <section className="card taste">
            <div><h2>내 취향</h2><p className="meta">{[...(prefs?.foods ?? []), ...(prefs?.cafes ?? []).map((c) => `카페에서 ${c}`), ...(prefs?.matters ?? [])].join(" · ") || "아직 안 골랐어요"}</p></div>
            <button type="button" onClick={onPrefs}>고치기</button>
          </section>
          <Saved key={`${version}${userId}`} />
        </>
      )}
      {view === "month" && <>
      {error && <p className="error">{error}</p>}

      {data && data.meals === 0 && <p className="count">이 달에는 기록이 없어요. 가게 기록에서 "점수와 가격도 남기기"를 누르면 모여요.</p>}
      {data && data.meals > 0 && (
        <section className="card report">
          <p className="big">{won(data.total)}</p>
          <p className="meta">
            {data.meals}끼 · 한 끼 평균 {data.average ? won(data.average) : "알 수 없음"}
            {data.last_total > 0 && ` · 지난달보다 ${won(Math.abs(diff))} ${diff >= 0 ? "더 씀" : "덜 씀"}`}
          </p>
          {data.no_price > 0 && <p className="meta">금액을 안 적은 {data.no_price}끼는 합계에서 빠졌어요.</p>}

          <h2>업종별</h2>
          {data.by_category.map((c) => (
            <div key={c.cat} className="bar">
              <span>{c.cat}</span>
              <i style={{ width: `${(c.won / max) * 100}%` }} />
              <span>{won(c.won)} · {c.meals}끼</span>
            </div>
          ))}

          <h2>먹은 기록</h2>
          <ul className="log">
            {data.records.map((x) => (
              <li key={x.id}>
                <span>{x.eaten_on.slice(5).replace("-", "/")}</span>
                <b>{x.name}</b>
                <span>{x.overall}점 · {x.won ? won(x.won) : "금액 없음"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {userId && <Taste key={version} userId={userId} />}
      </>}

      <details className="card">
        <summary>다른 기기에서 이어 보기</summary>
        <p>여기서 남긴 기록을 휴대폰이나 다른 컴퓨터에서도 볼 수 있어요.</p>
        <button type="button" className="main wide" onClick={copyLink}>내 기록 링크 복사</button>
        {note && <p role="status">{note}</p>}
        <p className="meta">이 링크를 열면 누구나 내 기록을 볼 수 있어요. 나한테만 보내세요.</p>
        <form onSubmit={useCode}>
          <h3>다른 기기에서 복사한 링크가 있나요?</h3>
          <div className="row">
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="링크 붙여 넣기" aria-label="다른 기기에서 복사한 링크" />
            <button type="submit" disabled={!code.trim()}>이어 보기</button>
          </div>
        </form>
      </details>
      <button type="button" className="erase" onClick={deleteAll}>{sure ? "정말 지울까요? 되돌릴 수 없어요" : "내 기록 모두 지우기"}</button>
      {erased && <p className="count" role="status">{erased}</p>}
    </>
  );
}
