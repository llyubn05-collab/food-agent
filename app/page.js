"use client";
// 메인 화면: 탭 세 개 (추천 / 같이 먹기 / 내 기록)
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import Popular from "../components/Popular";
import Prefs from "../components/Prefs";
import PartyBar from "../components/PartyBar";
import Rising from "../components/Rising";
import Report from "../components/Report";
import Sheet from "../components/Sheet";
import ShopCard from "../components/ShopCard";
import ShopList from "../components/ShopList";
import ShopMap from "../components/ShopMap";
import Together from "../components/Together";
import Waiting from "../components/Waiting";
import Trend from "../components/Trend";
import { Bob, BookIcon, FilterIcon, ForkIcon, PeopleIcon, PinIcon, SearchIcon, StoreIcon } from "../components/Icons";
import { useBasket } from "../lib/basket";
import { isGhost } from "../lib/ghost";
import { byBest } from "../lib/rank";
import { newIds, searchNew } from "../lib/newshops";
import { MENUS } from "../lib/menus";
import { TYPES, likeBonus, typeOf } from "../lib/kinds";
import { PLACES } from "../lib/places";
import { forgetPrefs, loadPrefs, savePrefs } from "../lib/prefs";
import { MIN_RATINGS } from "../lib/taste";
import { flat, loose, nameToFind } from "../lib/notes";
import { addMyScore } from "../lib/scores";
import { track } from "../lib/track";
import { codeIn, getUserId, setUserId } from "../lib/user";

const CATEGORIES = ["전체", ...TYPES.filter((t) => t !== "기타")];
const TABS = [["find", "추천", ForkIcon], ["together", "같이 먹기", PeopleIcon], ["report", "내 기록", BookIcon]];
const START = { radius: 500, category: "전체", noBar: false, goodOnly: false, sortBy: "best" };

export default function Home() {
  const [tab, setTab] = useState("find");
  const [place, setPlace] = useState(PLACES[0]);
  const basket = useBasket(); // 같이 먹기 후보
  const [prefs, setPrefs] = useState(null); // 내 취향. 아직 안 골랐으면 null
  const [asking, setAsking] = useState(""); // 취향 창: first 처음 왔을 때 / edit 고칠 때
  const [linked, setLinked] = useState(null); // 다른 기기에서 복사한 내 기록 링크로 들어왔을 때의 코드
  useEffect(() => {
    const id = location.hash.startsWith("#my=") ? codeIn(location.hash) : null;
    if (!location.hash.startsWith("#my=")) return;
    history.replaceState(null, "", location.pathname); // 주소에 코드가 남지 않게 지운다
    if (id && id !== getUserId()) setLinked(id);
  }, []);
  useEffect(() => { loadPrefs().then((p) => { setPrefs(p); if (!p) setAsking("first"); }); }, []);
  const go = (key) => { setTab(key); track("view_tab", { tab: key }); scrollTo(0, 0); };

  return (
    <main>
      {tab === "find" && <Find basket={basket} place={place} setPlace={setPlace} prefs={prefs} />}
      {tab === "together" && <Together basket={basket} onFind={() => go("find")} />}
      {tab === "report" && <Report prefs={prefs} onPrefs={() => setAsking("edit")} />}
      <p className="foot"><a href="/about">이용 안내</a><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">날씨 Open-Meteo.com</a></p>
      {linked && (
        <Sheet title="내 기록을 이어서 볼까요?" onClose={() => setLinked(null)}>
          <p>다른 기기에서 남긴 평가와 메모, 취향이 이 기기에도 나와요.</p>
          <p className="meta">이 기기에서 따로 남긴 기록은 화면에서 안 보이게 돼요. 내가 복사한 링크가 아니면 닫아 주세요.</p>
          <button type="button" className="main wide" onClick={() => { setUserId(linked); forgetPrefs(); location.reload(); }}>이어 보기</button>
        </Sheet>
      )}
      {asking && !linked && (
        <Prefs first={asking === "first"} value={prefs} onSaved={setPrefs}
          onClose={() => { // 고르지 않고 닫아도 다음에 다시 묻지 않는다
            setAsking("");
            if (!prefs) { const none = { foods: [], cafes: [], matters: [] }; setPrefs(none); savePrefs(none); }
          }} />
      )}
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

function Find({ basket, place, setPlace, prefs }) {
  const [now, setNow] = useState(""); // 지금 시간과 날씨
  const [f, setF] = useState(START); // 조건
  const [sheet, setSheet] = useState(false); // 조건 창
  const [q, setQ] = useState(""); // 가게 이름 검색어
  const [find, setFind] = useState({ kind: "near" }); // near 근처 / new 새로 오픈 / name 이름 / menu 순위에서 고른 메뉴
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [focusId, setFocusId] = useState(null); // 지도에서 고른 가게
  const [nRated, setNRated] = useState(0); // 내 평점 수 (10개부터 취향 순 정렬을 연다)
  const [fresh, setFresh] = useState(null); // 새로 오픈한 가게 번호
  useEffect(() => { newIds().then(setFresh).catch(() => {}); }, []);
  const [version, setVersion] = useState(0); // 평가를 남기면 목록을 다시 읽는다

  useEffect(() => {
    fetch("/api/context").then((r) => r.json()).then((d) => setNow(d.short)).catch(() => {});
  }, []);
  useEffect(() => {
    supabase.rpc("my_taste", { my_id: getUserId() }).then(({ data }) => setNRated(data?.n ?? 0));
  }, [version]);

  const around = find.kind === "near" || find.kind === "new";

  // 조건이 바뀔 때마다 DB에서 다시 찾는다. 늦게 온 예전 결과는 버린다
  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    (find.kind === "near" ? searchNear(place, f, prefs) : find.kind === "new" ? searchNew(place) : searchWords(place, find)).then(async ({ data, error }) => {
      const scored = await addMyScore(supabase, find.kind === "name" ? data : data?.filter((r) => !isGhost(r)), getUserId());
      const rows = find.kind === "near" && f.sortBy === "best" ? byBest(scored, prefs?.foods) : scored;
      if (!live) return;
      if (error) setError(error.message);
      else setRows(around && f.category !== "전체" ? rows.filter((r) => [f.category, "기타"].includes(typeOf(r))) : rows);
      setLoading(false);
    });
    return () => { live = false; };
  }, [place, f, find, version, prefs]);

  const [mapRows, setMapRows] = useState([]); // 네이버에서 확인되어 목록에 나온 가게
  // 종류를 골랐으면 네이버 업종으로 한 번 더 가린다 ("기타"로 신고된 곳은 네이버를 봐야 안다)
  const keep = useCallback((r, info) => (!around || f.category === "전체" || typeOf(r, info) === f.category) && !(f.noBar && typeOf(r, info) === "술집"), [around, f.category, f.noBar]);

  // 브라우저 위치 권한으로 현재 좌표 받기 (좌표는 DB에 저장하지 않음)
  function useMyLocation() {
    if (!navigator.geolocation) return setError("이 브라우저는 위치를 지원하지 않아요.");
    navigator.geolocation.getCurrentPosition(
      (pos) => setPlace({ name: "내 위치", lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => setError("위치 권한이 없어요. 역을 골라 주세요.")
    );
  }
  const canTaste = nRated >= MIN_RATINGS || prefs?.foods.length > 0; // 취향을 고르거나 기록이 쌓이면 열린다
  const set = (change) => { setF({ ...f, ...change }); if (!around) setFind({ kind: "near" }); };
  const changed = ["category", "noBar", "goodOnly", "sortBy", "radius"].filter((k) => f[k] !== START[k]).length;
  const title = around ? `${place.name} 근처` : `${find.word} 가게`;

  return (
    <>
      <div className="hero">
        <div className="herotop">
          <button type="button" onClick={() => setSheet(true)}><PinIcon />{place.name}</button>
          <span>{now}</span>
        </div>
        <p className="brand">냐미밥</p>
        <h1>오늘 뭐 먹지?</h1>
        <Bob width={190} />
      </div>
      <Agent place={place} basket={basket} prefs={prefs} onRated={() => setVersion(version + 1)} />

      <Trend picked={find.kind === "menu" ? find.word : ""} onPick={(word) => {
        setFind(find.word === word ? { kind: "near" } : { kind: "menu", word });
        document.getElementById("list")?.scrollIntoView({ behavior: "smooth" });
      }} />

      <Rising place={PLACES.some((p) => p.name === place.name) ? place.name : PLACES[0].name} onPick={(r) => {
        setFind({ kind: "name", word: r.name });
        document.getElementById("list")?.scrollIntoView({ behavior: "smooth" });
      }} />

      <Popular onPick={(r) => {
        setFind({ kind: "name", word: r.name });
        document.getElementById("list")?.scrollIntoView({ behavior: "smooth" });
      }} />

      <div className="listhead" id="list">
        <h2>{title}</h2>
        {!around && <button type="button" onClick={() => { setFind({ kind: "near" }); setQ(""); }}>근처 다시 보기</button>}
        {around && process.env.NEXT_PUBLIC_NAVER_MAP_KEY && rows.length > 0 && (
          <button type="button" className={showMap ? "on" : ""} aria-pressed={showMap} onClick={() => setShowMap(!showMap)}><PinIcon />지도로 보기</button>
        )}
      </div>
      {around && (
        <div className="chips kinds">
          <button type="button" className={find.kind === "near" ? "on" : ""} aria-pressed={find.kind === "near"} onClick={() => setFind({ kind: "near" })}>전체</button>
          <button type="button" className={find.kind === "new" ? "on" : ""} aria-pressed={find.kind === "new"} onClick={() => { setFind({ kind: "new" }); track("view_new"); }}><StoreIcon />새로 오픈</button>
        </div>
      )}
      {find.kind === "new" && <p className="sub">최근 두 달 안에 영업 신고를 한 가게예요. 가까운 순서로 보여 드려요.</p>}
      <form className="search" onSubmit={(e) => { e.preventDefault(); if (q.trim()) track("search_name"); setFind(q.trim() ? { kind: "name", word: q.trim() } : { kind: "near" }); }}>
        <label className="searchbox"><SearchIcon /><input type="search" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="가게 이름 찾기" aria-label="가게 이름" /></label>
        <button type="button" onClick={() => setSheet(true)}><FilterIcon />조건{changed > 0 && <b className="dot">{changed}</b>}</button>
      </form>

      {error && <p className="error">{error}</p>}
      {around && showMap && rows.length > 0 && <ShopMap place={place} rows={mapRows} onPick={(id) => setFocusId({ id })} />}
      {loading && !rows.length ? <p className="meta">찾는 중...</p> : !rows.length && !error && <p className="meta">찾은 가게가 없어요.</p>}
      <ShopList rows={rows} fresh={fresh} strict={find.kind === "new"} showNew={find.kind === "new"} keep={keep} basket={basket} focusId={focusId} onShown={setMapRows} onRated={() => setVersion(version + 1)} />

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
            {[["best", "추천 순"], ["distance", "가까운 순"], ["score", "점수 높은 순"], ["taste", "내 취향 순"]].map(([key, label]) => (
              <button type="button" key={key} className={f.sortBy === key ? "on" : ""} aria-pressed={f.sortBy === key} disabled={key === "taste" && !canTaste} onClick={() => set({ sortBy: key })}>
                {label}{key === "taste" && !canTaste && ` (기록 ${nRated}/${MIN_RATINGS})`}
              </button>
            ))}
          </div>
          <div className="chips">
            <button type="button" className={f.noBar ? "on" : ""} aria-pressed={f.noBar} onClick={() => set({ noBar: !f.noBar })}>술집 빼기</button>
            <button type="button" className={f.goodOnly ? "on" : ""} aria-pressed={f.goodOnly} onClick={() => set({ goodOnly: !f.goodOnly })}>착한가격만</button>
          </div>
          <button type="button" className="main wide" onClick={(e) => e.target.closest("dialog").close()}>{loading ? "찾는 중..." : around ? "가게 보기" : "닫기"}</button>
        </Sheet>
      )}
    </>
  );
}

// 근처 목록: 조건을 DB 함수에 넘긴다
async function searchNear(place, f, prefs) {
  const filters = {
    my_lat: place.lat,
    my_lon: place.lon,
    radius_m: f.radius,
    only_category: null,
    exclude_bar: f.noBar,
    only_good_price: f.goodOnly,
    max_rows: 1000,
  };
  if (f.sortBy !== "taste") return supabase.rpc("nearby_restaurants", { ...filters, sort_by: f.sortBy === "best" ? "distance" : f.sortBy });
  // 기록으로 계산한 예상 점수에 직접 고른 취향을 더하고, 1km마다 0.5점을 뺀 순서로 놓는다
  const { data, error } = await supabase.rpc("nearby_for_me", { ...filters, my_id: getUserId() });
  const foods = prefs?.foods ?? [];
  const rows = data?.map((r) => ({ ...r, expected: Number(r.expected) + likeBonus(r, foods) }))
    .sort((a, b) => b.expected - b.distance_m / 2000 - (a.expected - a.distance_m / 2000));
  return { data: rows, error };
}

// 이름이나 메뉴로 찾기: 관악구 전체에서 찾아 가까운 순으로 놓는다
async function searchWords(place, find) {
  const name = find.kind === "name" ? nameToFind(find.word) : ""; // 띄어쓰기가 달라도 찾는다 (멜로우스트리트 = 멜로우 스트리트)
  const clean = (w) => w.replace(/[%_\\,()"*]/g, ""); // 검색 조건에서 특별한 뜻이 있는 글자는 뺀다
  const words = (find.kind === "menu" ? MENUS[find.word] : [name]).map(clean).filter(Boolean);
  if (!words.length) return { data: [] };
  const columns = find.kind === "menu" ? ["name", "category_sub"] : ["name"];
  const { data, error } = await supabase.from("restaurants")
    .select("id,name,category,category_sub,road_address,lat,lon,years_open,good_price,good_price_menu,good_price_won,is_bar")
    .or(words.flatMap((w) => columns.map((c) => `${c}.ilike."${name ? loose(w) : `%${w}%`}"`)).join(",")).limit(500);
  const far = (r) => (r.lat == null ? null : Math.round(Math.hypot((r.lat - place.lat) * 111000, (r.lon - place.lon) * 88000)));
  const full = flat(find.word); // 적은 이름 그대로인 곳을 먼저, 그다음은 가까운 순
  const near = data?.filter((r) => !name || flat(r.name).includes(name)).map((r) => ({ ...r, distance_m: far(r) })).sort((a, b) => (name ? (flat(b.name) === full) - (flat(a.name) === full) : 0) || (a.distance_m ?? 1e9) - (b.distance_m ?? 1e9)).slice(0, 50);
  if (!near?.length) return { error, data: near };
  const { data: sums } = await supabase.from("rating_summary").select("restaurant_id,n_ratings,overall").in("restaurant_id", near.map((r) => r.id)); // 모두의 평균 점수
  const sumOf = new Map((sums ?? []).map((s) => [s.restaurant_id, s]));
  return { error, data: near.map((r) => ({ ...r, n_ratings: sumOf.get(r.id)?.n_ratings, overall: sumOf.get(r.id)?.overall })) };
}

// 대화형 추천: 서버의 /api/chat 에이전트에게 요청을 보내고 가게 카드로 보여 준다
const EXAMPLES = ["뜨끈한 국물", "혼밥", "만 원 이하", "분위기 좋은 곳", "술 없이"];
function Agent({ place, basket, prefs, onRated }) {
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState(null);
  const [busy, setBusy] = useState(false);

  const asked = useRef(""); // 방금 물은 말. 같은 말을 다시 물으면 이미 본 곳을 뺀다
  const seen = useRef([]);

  async function ask(e, example) {
    e?.preventDefault();
    const message = example ?? text;
    if (!message.trim() || busy) return;
    setText(message);
    track("ask_ai", { input: example ? "example" : "typed", location: place.name === "내 위치" ? "gps" : "station", again: message === asked.current });
    const start = Date.now();
    setBusy(true);
    setAnswer(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, place, myId: getUserId(), prefs, seen: message === asked.current ? seen.current : [] }),
      });
      const result = await res.json();
      setAnswer(result);
      seen.current = [...(message === asked.current ? seen.current : []), ...(result.picks ?? []).map((p) => p.id)];
      asked.current = message;
      if (result.error) track("ai_error", { reason: res.status === 429 ? "limit" : "error" });
      else track("view_picks", { pick_count: result.found?.items.length || (result.picks?.length ?? 0), source: result.found ? "google" : result.from ?? "data", wait_seconds: Math.round((Date.now() - start) / 1000) });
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
        {busy && <Waiting text={text} prefs={prefs} />}
        {answer?.error && <p className="error">{answer.error}</p>}
        {answer && !answer.error && (
          <section className="picks">
            <div className="pickhead"><Bob width={84} mood="joy" /><h2>{answer.found ? "이런 곳은 어때요?" : answer.picks?.length ? `이 ${["", "한", "두", "세"][answer.picks.length] ?? answer.picks.length} 곳 어때요?` : "못 찾았어요"}</h2></div>
            {answer.found && <Found {...answer.found} />}
            {answer.found && answer.picks?.length > 0 && <h3 className="mine">바로 담을 수 있는 가게</h3>}
            <ul className="cards">{answer.picks?.map((p) => <ShopCard key={p.id} r={p} basket={basket} from="ai" reason={p.reason} onRated={onRated} />)}</ul>
            {answer.reply && <p className="meta">{answer.reply.replace(/\*\*/g, "")}</p>}
            {(answer.found || answer.picks?.length > 0) && <button type="button" className="more" disabled={busy} onClick={() => ask()}>다시 골라 주세요</button>}
          </section>
        )}
      </div>
    </>
  );
}

// AI가 구글 지도 후기와 웹에서 찾은 답. 내용은 고치지 않고 가게마다 출처를 바로 아래에 붙인다 (구글 약관)
function Found({ items, search }) {
  return (
    <div className="card found">
      {items.map((x) => (
        <div key={x.name}>
          <h3>{x.name}</h3>
          <p>{x.reason}</p>
          <p className="sources">{x.sources.map((s) => <a key={s.uri} href={s.uri} target="_blank" rel="noreferrer" onClick={() => track("open_source")}>{s.map && <span translate="no">Google Maps</span>} {s.title}</a>)}</p>
        </div>
      ))}
      {search && <iframe title="구글 검색어" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={`<base target="_blank"><style>body{margin:0}</style>${search}`} />}
    </div>
  );
}
