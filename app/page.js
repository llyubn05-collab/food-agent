"use client";
// 메인 화면: 위치 고르기 → 조건 고르기 → DB 함수(nearby_restaurants) 호출 → 식당 카드 목록
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import NewShops from "../components/NewShops";
import PartyBar from "../components/PartyBar";
import Report from "../components/Report";
import ShopCard from "../components/ShopCard";
import Together from "../components/Together";
import { naverBlog, naverShop } from "../lib/links";
import { useBasket } from "../lib/basket";
import { MIN_RATINGS } from "../lib/taste";
import { addExtra } from "../lib/service";
import { getUserId } from "../lib/user";

// 위치 권한이 없을 때 쓸 기준점 (역 좌표)
const PLACES = [
  { name: "서울대입구역", lat: 37.4812, lon: 126.9527 },
  { name: "낙성대역", lat: 37.4769, lon: 126.9636 },
  { name: "봉천역", lat: 37.4825, lon: 126.9417 },
  { name: "사당역", lat: 37.4765, lon: 126.9816 },
];
const CATEGORIES = ["전체", "한식", "일식", "중국식", "경양식", "분식", "커피숍", "호프/통닭", "기타"];
const TABS = [["find", "추천"], ["together", "같이 먹기"], ["new", "새로 생긴 가게"], ["report", "월간 리포트"]];

// 탭 네 개: 추천 / 같이 먹기 / 새로 생긴 가게 / 월간 리포트
export default function Home() {
  const [tab, setTab] = useState("find");
  const basket = useBasket(); // 같이 먹기 후보
  const [now, setNow] = useState(""); // 지금 시간과 날씨
  useEffect(() => {
    fetch("/api/context").then((r) => r.json()).then((d) => setNow(d.text)).catch(() => {});
  }, []);

  return (
    <main>
      <header>
        <h1>오늘 뭐 먹지</h1>
        <p className="sub">{now ? `지금 ${now}` : "관악구 영업 중 식당 5,693곳"}</p>
      </header>
      <nav className="row tabs">
        {TABS.map(([key, label]) => (
          <button key={key} className={tab === key ? "on" : ""} onClick={() => setTab(key)}>{label}</button>
        ))}
      </nav>
      {tab === "find" && <Find basket={basket} />}
      {tab === "together" && <Together basket={basket} onFind={() => setTab("find")} />}
      {tab === "new" && <NewShops basket={basket} />}
      {tab === "report" && <Report />}
      <p className="source"><a href="/about">이용 안내</a> · 날씨: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a></p>
      <PartyBar basket={basket} />
    </main>
  );
}

function Find({ basket }) {
  const [place, setPlace] = useState(PLACES[0]);
  const [radius, setRadius] = useState(500);
  const [category, setCategory] = useState("전체");
  const [noBar, setNoBar] = useState(false);
  const [goodOnly, setGoodOnly] = useState(false);
  const [sortBy, setSortBy] = useState("distance");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState("dine_in"); // 가서 먹기 / 배달
  const [confirmed, setConfirmed] = useState(false); // 배달이 확인된 곳만 보기
  const [q, setQ] = useState(""); // 가게 이름 검색어
  const [nRated, setNRated] = useState(0); // 내 평점 수 (10개부터 취향 순 정렬을 연다)

  const countMine = () => supabase.rpc("my_taste", { my_id: getUserId() }).then(({ data }) => setNRated(data?.n ?? 0));
  useEffect(() => { countMine(); }, []);

  // 조건이 바뀔 때마다 DB 함수를 다시 부른다
  async function search() {
    setLoading(true);
    setError("");
    if (q.trim()) return searchByName();
    const filters = {
      my_lat: place.lat,
      my_lon: place.lon,
      radius_m: radius,
      only_category: category === "전체" ? null : category,
      exclude_bar: noBar,
      only_good_price: goodOnly,
      max_rows: 100,
    };
    let query;
    if (mode === "delivery" && confirmed) { // 반경 안 전체에서 배달이 확인된 가게만 고른다
      const { data: ids } = await supabase.rpc("service_shop_ids", { what: "delivery" });
      query = supabase.rpc("nearby_restaurants", { ...filters, max_rows: 10000, sort_by: sortBy === "score" ? "score" : "distance" }).in("id", ids ?? []);
    } else if (sortBy === "taste") query = supabase.rpc("nearby_for_me", { ...filters, my_id: getUserId() });
    else query = supabase.rpc("nearby_restaurants", { ...filters, sort_by: sortBy });
    const { data, error } = await query;
    if (error) setError(error.message);
    else setRows(await addExtra(supabase, data, getUserId()));
    setLoading(false);
  }

  // 이름으로 찾기: 위치와 상관없이 관악구 전체에서 (평가할 가게를 찾을 때 편하다)
  async function searchByName() {
    const word = q.trim().replace(/[%_\\]/g, ""); // LIKE 검색에서 특별한 뜻이 있는 글자는 뺀다
    const { data, error } = await supabase.from("restaurants")
      .select("id,name,category,category_sub,road_address,lat,lon,years_open,good_price,good_price_menu,good_price_won,is_bar")
      .ilike("name", `%${word}%`).limit(50);
    if (error) setError(error.message);
    else setRows(await addExtra(supabase, data, getUserId()));
    setLoading(false);
  }
  useEffect(() => { search(); }, [place, radius, category, noBar, goodOnly, sortBy, mode, confirmed]);

  // 브라우저 위치 권한으로 현재 좌표 받기 (좌표는 DB에 저장하지 않음)
  function useMyLocation() {
    if (!navigator.geolocation) return setError("이 브라우저는 위치를 지원하지 않아요.");
    navigator.geolocation.getCurrentPosition(
      (pos) => setPlace({ name: "내 위치", lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => setError("위치 권한이 없어요. 역을 골라 주세요.")
    );
  }

  return (
    <>
      <section className="controls">
        <div className="row">
          <button className={mode === "dine_in" ? "on" : ""} onClick={() => setMode("dine_in")}>가서 먹기</button>
          <button className={mode === "delivery" ? "on" : ""} onClick={() => setMode("delivery")}>배달</button>
        </div>
        {mode === "delivery" && (
          <p className="meta">
            초록색 "배달 가능"은 이용자가 확인해 준 곳이에요. 미확인인 곳은 이름을 복사해 앱에서 찾아보세요:{" "}
            <a href="https://www.baemin.com" target="_blank" rel="noreferrer">배달의민족</a>{" · "}
            <a href="https://www.coupangeats.com" target="_blank" rel="noreferrer">쿠팡이츠</a>{" · "}
            <a href="https://www.yogiyo.co.kr" target="_blank" rel="noreferrer">요기요</a>
          </p>
        )}
        <div className="row">
          {PLACES.map((p) => (
            <button key={p.name} className={place.name === p.name ? "on" : ""} onClick={() => setPlace(p)}>
              {p.name}
            </button>
          ))}
          <button className={place.name === "내 위치" ? "on" : ""} onClick={useMyLocation}>내 위치</button>
        </div>

        <div className="row">
          <label>
            반경 {radius}m
            <input type="range" min="200" max="1500" step="100" value={radius}
              onChange={(e) => setRadius(Number(e.target.value))} />
          </label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="distance">가까운 순</option>
            <option value="score">모두의 점수 높은 순</option>
            <option value="taste" disabled={nRated < MIN_RATINGS}>
              {nRated < MIN_RATINGS ? `내 취향 순 (평가 ${MIN_RATINGS - nRated}개 더 필요)` : "내 취향 순"}
            </option>
          </select>
        </div>

        <div className="row">
          <label className="check"><input type="checkbox" checked={noBar} onChange={(e) => setNoBar(e.target.checked)} /> 술집 빼기</label>
          <label className="check"><input type="checkbox" checked={goodOnly} onChange={(e) => setGoodOnly(e.target.checked)} /> 착한가격만</label>
          {mode === "delivery" && <label className="check"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /> 배달 확인된 곳만</label>}
        </div>
      </section>

      <Agent place={place} mode={mode} basket={basket} />

      <form className="row find" onSubmit={(e) => { e.preventDefault(); search(); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="가게 이름으로 찾기 (비우면 근처 목록)" aria-label="가게 이름" />
        <button type="submit">찾기</button>
      </form>

      <p className="meta tasteline">
        {nRated < MIN_RATINGS
          ? `취향 학습 ${nRated}/${MIN_RATINGS} · 먹어 본 가게를 평가하면 내 취향대로 추천해요`
          : "취향 학습 완료 · 위에서 \"내 취향 순\"을 골라 보세요"}
      </p>
      <p className="count">
        {loading ? "찾는 중..." : rows[0] && rows[0].distance_m == null ? `이름 검색 ${rows.length}곳` : `${place.name} 기준 ${rows.length}곳${rows.length === 100 ? " (가까운 100곳까지)" : ""}`}
      </p>
      {error && <p className="error">{error}</p>}
      {!loading && !error && confirmed && mode === "delivery" && rows.length === 0 && (
        <p className="meta">이 근처에는 아직 확인된 배달 가게가 없어요. 카드의 "배달·포장 알려주기"로 첫 번째로 알려 주세요.</p>
      )}

      <ul className="cards">
        {rows.map((r) => <ShopCard key={r.id} r={r} delivery={mode === "delivery"} basket={basket} onRated={() => { search(); countMine(); }} />)}
      </ul>
    </>
  );
}

// 대화형 추천: 서버의 /api/chat 에이전트에게 요청을 보내고 답을 보여 준다
function Agent({ place, mode, basket }) {
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);
  const examples = ["혼밥, 만 원 이하로 든든하게", "2명, 술 말고 분위기 좋은 곳", "비 오는 날 국물 요리"];

  async function ask(e, q) {
    e?.preventDefault();
    const message = q ?? text;
    if (!message.trim()) return;
    setText(message);
    setBusy(true);
    setAnswer(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, place, mode, myId: getUserId() }),
      });
      setAnswer(await res.json());
    } catch (err) {
      setAnswer({ error: String(err) });
    }
    setBusy(false);
  }

  // **굵게** 표시만 간단히 처리 (값은 텍스트로만 넣어서 안전하게)
  const render = (s) => s.split(/(\*\*[^*]+\*\*)/).map((part, i) =>
    part.startsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : part);

  return (
    <section className="agent">
      <form onSubmit={ask} className="row">
        <input id="agent-q" value={text} onChange={(e) => setText(e.target.value)}
          placeholder="오늘 어떤 게 먹고 싶어요? (예: 2명, 만 원 이하, 매운 거)" />
        <button type="submit" className="on" disabled={busy}>{busy ? "고르는 중..." : "추천받기"}</button>
      </form>
      <div className="row">
        {examples.map((q) => <button key={q} type="button" className="chip" onClick={(e) => ask(e, q)}>{q}</button>)}
      </div>
      <p className="ainote">
        입력한 말은 Google AI로 전달되니 개인정보는 적지 마세요.{answer?.left != null && ` 오늘 ${answer.left}번 더 추천받을 수 있어요.`}
      </p>
      {answer?.error && <p className="error">{answer.error}</p>}
      {answer?.reply && (
        <div className="answer">
          {answer.reply.split("\n").map((line, i) => <p key={i}>{render(line)}</p>)}
          <div className="row">
            {answer.picks?.map((p) => (
              <span key={p.id} className="pick">
                <a className="naver" target="_blank" rel="noreferrer" href={naverShop(p)}>{p.name} 지도</a>
                <a className="naver blog" target="_blank" rel="noreferrer" href={naverBlog(p.q)}>후기</a>
                <button type="button" disabled={basket.full && !basket.has(p.id)} onClick={() => basket.toggle(p)}>{basket.has(p.id) ? "담음" : "후보"}</button>
              </span>
            ))}
          </div>
          {answer.time && (
            <p className="source">
              걸린 시간 {(answer.time.total / 1000).toFixed(1)}초 (AI {answer.time.aiCalls}번 {(answer.time.ai / 1000).toFixed(1)}초, DB {(answer.time.db / 1000).toFixed(1)}초) · 서버 위치 {answer.time.region}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
