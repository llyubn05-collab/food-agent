"use client";
// 메인 화면: 탭 네 개 (추천 / 같이 먹기 / 새 가게 / 내 기록)
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import NewShops from "../components/NewShops";
import PartyBar from "../components/PartyBar";
import Report from "../components/Report";
import Sheet from "../components/Sheet";
import ShopCard from "../components/ShopCard";
import ShopList from "../components/ShopList";
import ShopMap from "../components/ShopMap";
import Together from "../components/Together";
import Trend from "../components/Trend";
import { Bob, BookIcon, FilterIcon, ForkIcon, PeopleIcon, PinIcon, SearchIcon, StoreIcon } from "../components/Icons";
import { useBasket } from "../lib/basket";
import { MENUS } from "../lib/menus";
import { MIN_RATINGS } from "../lib/taste";
import { addMyScore } from "../lib/scores";
import { track } from "../lib/track";
import { getUserId } from "../lib/user";

// 위치 권한이 없을 때 쓸 기준점 (역 좌표)
const PLACES = [
  { name: "서울대입구역", lat: 37.4812, lon: 126.9527 },
  { name: "낙성대역", lat: 37.4769, lon: 126.9636 },
  { name: "봉천역", lat: 37.4825, lon: 126.9417 },
  { name: "사당역", lat: 37.4765, lon: 126.9816 },
];
const CATEGORIES = ["전체", "한식", "일식", "중국식", "경양식", "분식", "커피숍", "호프/통닭", "기타"];
const TABS = [["find", "추천", ForkIcon], ["together", "같이 먹기", PeopleIcon], ["new", "새 가게", StoreIcon], ["report", "내 기록", BookIcon]];
const START = { radius: 500, category: "전체", noBar: false, goodOnly: false, sortBy: "distance" };

export default function Home() {
  const [tab, setTab] = useState("find");
  const [place, setPlace] = useState(PLACES[0]);
  const basket = useBasket(); // 같이 먹기 후보
  const go = (key) => { setTab(key); track("view_tab", { tab: key }); scrollTo(0, 0); };

  return (
    <main>
      {tab === "find" && <Find basket={basket} place={place} setPlace={setPlace} />}
      {tab === "together" && <Together basket={basket} onFind={() => go("find")} />}
      {tab === "new" && <NewShops basket={basket} />}
      {tab === "report" && <Report />}
      <p className="foot"><a href="/about">이용 안내</a><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">날씨 Open-Meteo.com</a></p>
      <div className="dock">
        <PartyBar basket={basket} />
        <nav aria-label="메뉴">
          {TABS.map(([key, label, TabIcon]) => (
            <button type="button" key={key} className={tab === key ? "on" : ""} aria-current={tab === key ? "page" : undefined} onClick={() => go(key)}><TabIcon />{label}</button>
          ))}
        </nav>
      </div>
    </main>
  );
}

function Find({ basket, place, setPlace }) {
  const [now, setNow] = useState(""); // 지금 시간과 날씨
  const [f, setF] = useState(START); // 조건
  const [sheet, setSheet] = useState(false); // 조건 창
  const [q, setQ] = useState(""); // 가게 이름 검색어
  const [find, setFind] = useState({ kind: "near" }); // near 근처 / name 이름 / menu 순위에서 고른 메뉴
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [focusId, setFocusId] = useState(null); // 지도에서 고른 가게
  const [nRated, setNRated] = useState(0); // 내 평점 수 (10개부터 취향 순 정렬을 연다)
  const [version, setVersion] = useState(0); // 평가를 남기면 목록을 다시 읽는다

  useEffect(() => {
    fetch("/api/context").then((r) => r.json()).then((d) => setNow(d.short)).catch(() => {});
  }, []);
  useEffect(() => {
    supabase.rpc("my_taste", { my_id: getUserId() }).then(({ data }) => setNRated(data?.n ?? 0));
  }, [version]);

  // 조건이 바뀔 때마다 DB에서 다시 찾는다. 늦게 온 예전 결과는 버린다
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    (find.kind === "near" ? searchNear(place, f) : searchWords(place, find)).then(async ({ data, error }) => {
      const rows = await addMyScore(supabase, data, getUserId());
      if (!live) return;
      if (error) setError(error.message);
      else setRows(rows);
      setLoading(false);
    });
    return () => { live = false; };
  }, [place, f, find, version]);

  // 브라우저 위치 권한으로 현재 좌표 받기 (좌표는 DB에 저장하지 않음)
  function useMyLocation() {
    if (!navigator.geolocation) return setError("이 브라우저는 위치를 지원하지 않아요.");
    navigator.geolocation.getCurrentPosition(
      (pos) => setPlace({ name: "내 위치", lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => setError("위치 권한이 없어요. 역을 골라 주세요.")
    );
  }
  const set = (change) => { setF({ ...f, ...change }); setFind({ kind: "near" }); };
  const changed = ["category", "noBar", "goodOnly", "sortBy", "radius"].filter((k) => f[k] !== START[k]).length;
  const title = find.kind === "near" ? `${place.name} 근처` : `${find.word} 가게`;

  return (
    <>
      <div className="hero">
        <div className="herotop">
          <button type="button" onClick={() => setSheet(true)}><PinIcon />{place.name}</button>
          <span>{now}</span>
        </div>
        <h1>오늘 뭐 먹지?</h1>
        <Bob width={190} />
      </div>
      <Agent place={place} basket={basket} onRated={() => setVersion(version + 1)} />

      <Trend picked={find.kind === "menu" ? find.word : ""} onPick={(word) => {
        setFind(find.word === word ? { kind: "near" } : { kind: "menu", word });
        document.getElementById("list")?.scrollIntoView({ behavior: "smooth" });
      }} />

      <div className="listhead" id="list">
        <h2>{title}</h2>
        {find.kind !== "near" && <button type="button" onClick={() => { setFind({ kind: "near" }); setQ(""); }}>근처 다시 보기</button>}
        {find.kind === "near" && process.env.NEXT_PUBLIC_NAVER_MAP_KEY && rows.length > 0 && (
          <button type="button" className={showMap ? "on" : ""} aria-pressed={showMap} onClick={() => setShowMap(!showMap)}><PinIcon />지도로 보기</button>
        )}
      </div>
      <form className="search" onSubmit={(e) => { e.preventDefault(); setFind(q.trim() ? { kind: "name", word: q.trim() } : { kind: "near" }); }}>
        <label className="searchbox"><SearchIcon /><input type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="가게 이름 찾기" aria-label="가게 이름" /></label>
        <button type="button" onClick={() => setSheet(true)}><FilterIcon />조건{changed > 0 && <b className="dot">{changed}</b>}</button>
      </form>

      {error && <p className="error">{error}</p>}
      {find.kind === "near" && showMap && rows.length > 0 && <ShopMap place={place} rows={rows} onPick={(id) => setFocusId({ id })} />}
      {loading && !rows.length ? <p className="meta">찾는 중...</p> : !rows.length && !error && <p className="meta">찾은 가게가 없어요.</p>}
      <ShopList rows={rows} basket={basket} focusId={focusId} onRated={() => setVersion(version + 1)} />

      {sheet && (
        <Sheet title="어디서, 무엇을?" onClose={() => setSheet(false)}>
          <h3>위치</h3>
          <div className="chips">
            {PLACES.map((p) => <button type="button" key={p.name} className={place.name === p.name ? "on" : ""} aria-pressed={place.name === p.name} onClick={() => setPlace(p)}>{p.name}</button>)}
            <button type="button" className={place.name === "내 위치" ? "on" : ""} aria-pressed={place.name === "내 위치"} onClick={useMyLocation}>내 위치</button>
          </div>
          {error && <p className="error">{error}</p>}
          <h3>종류</h3>
          <div className="chips">
            {CATEGORIES.map((c) => <button type="button" key={c} className={f.category === c ? "on" : ""} aria-pressed={f.category === c} onClick={() => set({ category: c })}>{c}</button>)}
          </div>
          <h3>거리</h3>
          <div className="chips">
            {[300, 500, 1000, 1500].map((m) => <button type="button" key={m} className={f.radius === m ? "on" : ""} aria-pressed={f.radius === m} onClick={() => set({ radius: m })}>{m < 1000 ? `${m}m` : `${m / 1000}km`}</button>)}
          </div>
          <h3>순서</h3>
          <div className="chips">
            {[["distance", "가까운 순"], ["score", "점수 높은 순"], ["taste", "내 취향 순"]].map(([key, label]) => (
              <button type="button" key={key} className={f.sortBy === key ? "on" : ""} aria-pressed={f.sortBy === key} disabled={key === "taste" && nRated < MIN_RATINGS} onClick={() => set({ sortBy: key })}>
                {label}{key === "taste" && nRated < MIN_RATINGS && ` (평가 ${nRated}/${MIN_RATINGS})`}
              </button>
            ))}
          </div>
          <div className="chips">
            <button type="button" className={f.noBar ? "on" : ""} aria-pressed={f.noBar} onClick={() => set({ noBar: !f.noBar })}>술집 빼기</button>
            <button type="button" className={f.goodOnly ? "on" : ""} aria-pressed={f.goodOnly} onClick={() => set({ goodOnly: !f.goodOnly })}>착한가격만</button>
          </div>
          <button type="button" className="main wide" onClick={(e) => e.target.closest("dialog").close()}>{loading ? "찾는 중..." : find.kind === "near" ? `${rows.length}곳 보기` : "닫기"}</button>
        </Sheet>
      )}
    </>
  );
}

// 근처 목록: 조건을 DB 함수에 넘긴다
function searchNear(place, f) {
  const filters = {
    my_lat: place.lat,
    my_lon: place.lon,
    radius_m: f.radius,
    only_category: f.category === "전체" ? null : f.category,
    exclude_bar: f.noBar,
    only_good_price: f.goodOnly,
    max_rows: 100,
  };
  return f.sortBy === "taste"
    ? supabase.rpc("nearby_for_me", { ...filters, my_id: getUserId() })
    : supabase.rpc("nearby_restaurants", { ...filters, sort_by: f.sortBy });
}

// 이름이나 메뉴로 찾기: 관악구 전체에서 찾아 가까운 순으로 놓는다
async function searchWords(place, find) {
  const clean = (w) => w.replace(/[%_\\,()"*]/g, ""); // 검색 조건에서 특별한 뜻이 있는 글자는 뺀다
  const words = (find.kind === "menu" ? MENUS[find.word] : [find.word]).map(clean).filter(Boolean);
  if (!words.length) return { data: [] };
  const columns = find.kind === "menu" ? ["name", "category_sub"] : ["name"];
  const { data, error } = await supabase.from("restaurants")
    .select("id,name,category,category_sub,road_address,lat,lon,years_open,good_price,good_price_menu,good_price_won,is_bar")
    .or(words.flatMap((w) => columns.map((c) => `${c}.ilike."%${w}%"`)).join(",")).limit(500);
  const far = (r) => (r.lat == null ? null : Math.round(Math.hypot((r.lat - place.lat) * 111000, (r.lon - place.lon) * 88000)));
  return { error, data: data?.map((r) => ({ ...r, distance_m: far(r) })).sort((a, b) => (a.distance_m ?? 1e9) - (b.distance_m ?? 1e9)).slice(0, 50) };
}

// 대화형 추천: 서버의 /api/chat 에이전트에게 요청을 보내고 가게 카드로 보여 준다
const EXAMPLES = ["뜨끈한 국물", "혼밥", "만 원 이하", "분위기 좋은 곳", "술 없이"];
function Agent({ place, basket, onRated }) {
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);

  async function ask(e, example) {
    e?.preventDefault();
    const message = example ?? text;
    if (!message.trim() || busy) return;
    setText(message);
    track("ask_ai", { input: example ? "example" : "typed", location: place.name === "내 위치" ? "gps" : "station" });
    setBusy(true);
    setAnswer(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, place, myId: getUserId() }),
      });
      const result = await res.json();
      setAnswer(result);
      if (result.error) track("ai_error", { reason: res.status === 429 ? "limit" : "error" });
      else track("view_picks", { pick_count: result.picks?.length ?? 0 });
    } catch {
      setAnswer({ error: "연결이 끊겼어요. 다시 눌러 주세요." });
    }
    setBusy(false);
  }

  return (
    <>
      <form className="ask" onSubmit={ask}>
        <label htmlFor="agent-q">지금 어떤 게 당겨요?</label>
        <input id="agent-q" value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 2명, 만 원 이하, 매운 거" />
        <button type="submit" className="main wide" disabled={busy}>{busy ? "고르는 중..." : "골라 주세요"}</button>
      </form>
      <div className="chips center">
        {EXAMPLES.map((w) => <button key={w} type="button" disabled={busy} onClick={() => ask(null, w)}>{w}</button>)}
      </div>
      <div aria-live="polite">
        {answer?.error && <p className="error">{answer.error}</p>}
        {answer && !answer.error && (
          <section className="picks">
            <div className="pickhead"><Bob width={84} mood="joy" /><h2>{answer.picks?.length ? `이 ${["", "한", "두", "세"][answer.picks.length] ?? answer.picks.length} 곳 어때요?` : "못 찾았어요"}</h2></div>
            <ul className="cards">{answer.picks?.map((p) => <ShopCard key={p.id} r={p} basket={basket} from="ai" reason={p.reason} onRated={onRated} />)}</ul>
            {answer.reply && <p className="meta">{answer.reply.replace(/\*\*/g, "")}</p>}
            {answer.picks?.length > 0 && <button type="button" className="more" disabled={busy} onClick={() => ask()}>다시 골라 주세요</button>}
          </section>
        )}
      </div>
    </>
  );
}
