"use client";
// 가게 이름을 쉼표나 줄바꿈으로 여러 개 적으면 우리 목록에서 찾아 한 번에 저장한다
import { useState } from "react";
import Sheet from "./Sheet";
import { VERDICTS, findByName, saveNote } from "../lib/notes";
import { track } from "../lib/track";

const MAX = 30;
export default function AddMany({ start, onClose, onDone }) {
  const [text, setText] = useState("");
  const [verdict, setVerdict] = useState(start);
  const [found, setFound] = useState(null); // [{ word, shops, pick }] pick: 가게 번호 / null 이름만 / "skip" 빼기
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function find(e) {
    e.preventDefault();
    const words = [...new Set(text.split(/[,\n/·]+/).map((w) => w.replace(/^[\s\-•*]+|\s*(등등|등)?\s*(있음)?[\s.]*$/g, "").trim()).filter(Boolean))].slice(0, MAX);
    if (!words.length) return;
    setBusy(true);
    setFound(await Promise.all(words.map(async (word) => {
      const shops = await findByName(word);
      return { word: word.slice(0, 60), shops, pick: shops[0]?.id ?? null };
    })));
    setBusy(false);
  }
  async function save() {
    setBusy(true);
    setError("");
    const chosen = found.filter((f) => f.pick !== "skip");
    const results = await Promise.all(chosen.map((f) => saveNote({ id: f.pick, name: f.word, verdict })));
    setBusy(false);
    const failed = results.find((r) => r.error);
    if (failed) return setError(failed.error.message);
    track("add_many", { shop_count: chosen.length });
    onDone();
  }
  const choose = (i, pick) => setFound(found.map((f, k) => (k === i ? { ...f, pick } : f)));
  const count = found?.filter((f) => f.pick !== "skip").length ?? 0;

  return (
    <Sheet title="여러 곳 한 번에 넣기" onClose={onClose}>
      {!found ? (
        <form className="rating" onSubmit={find}>
          <textarea value={text} rows={5} onChange={(e) => setText(e.target.value)} placeholder="상무초밥, 삐딱, 축상" aria-label="가게 이름들" />
          <button type="submit" className="main wide" disabled={busy || !text.trim()}>{busy ? "찾는 중..." : "가게 찾기"}</button>
        </form>
      ) : (
        <div className="rating">
          <div className="seg" role="group" aria-label="기록 종류">
            {VERDICTS.map(([value, label]) => <button type="button" key={value} className={verdict === value ? "on" : ""} aria-pressed={verdict === value} onClick={() => setVerdict(value)}>{label}</button>)}
          </div>
          {found.map((f, i) => (
            <label key={f.word} className="match">
              <b>{f.word}</b>
              <select value={String(f.pick)} onChange={(e) => choose(i, e.target.value === "skip" ? "skip" : e.target.value === "null" ? null : Number(e.target.value))}>
                {f.shops.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.road_address?.replace(/^서울특별시 관악구 /, "").split(",")[0]}</option>)}
                <option value="null">이름만 저장</option>
                <option value="skip">빼기</option>
              </select>
            </label>
          ))}
          {error && <p className="error">{error}</p>}
          <button type="button" className="main wide" disabled={busy || !count} onClick={save}>{busy ? "저장 중..." : `${count}곳 저장`}</button>
          <button type="button" onClick={() => setFound(null)}>다시 적기</button>
        </div>
      )}
    </Sheet>
  );
}
