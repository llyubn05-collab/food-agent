"use client";
// 추천을 기다리는 동안 보이는 화면: 냠냠이가 음식을 하나씩 떠올리고, 지금 하는 일을 순서대로 알려 준다
import { useEffect, useRef, useState } from "react";
import { Bob, Dish } from "./Icons";
import { wantsSearch } from "../lib/route";

const STEPS = ["냠냠이가 읽고 있어요", "걸어갈 만한 가게를 모으고 있어요", "지금도 있는 가게인지 확인하고 있어요", "냠냠이가 세 곳으로 좁히고 있어요"];
const LONG_STEPS = ["냠냠이가 읽고 있어요", "구글 지도 후기를 찾아보고 있어요", "다녀온 사람들의 글을 읽고 있어요", "가게를 하나씩 비교하고 있어요", "냠냠이가 가장 잘 맞는 곳을 고르고 있어요"];
const DISHES = ["초밥", "국밥", "파스타", "햄버거", "떡볶이", "삼겹살", "라멘", "피자", "샐러드", "치킨"];

export default function Waiting({ text, prefs }) {
  const [sec, setSec] = useState(0);
  const box = useRef(null);
  useEffect(() => {
    box.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const timer = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const long = wantsSearch(text, prefs);
  const steps = long ? LONG_STEPS : STEPS;
  const at = Math.min(steps.length - 1, Math.floor(sec / (long ? 3 : 2)));
  return (
    <section className="waiting" ref={box}>
      <div className="thought" aria-hidden="true"><span key={sec}><Dish category={DISHES[sec % DISHES.length]} size={64} /></span></div>
      <Bob width={130} mood="joy" />
      <p className="now" role="status">{sec >= (long ? 17 : 14) ? "거의 다 됐어요. 조금만 기다려 주세요" : steps[at]}</p>
      <div className="dots" aria-hidden="true">{steps.map((s, i) => <i key={s} className={i <= at ? "on" : ""} />)}</div>
    </section>
  );
}
