"use client";
// 이용 안내에서 이 브라우저의 이용 기록 수집을 끄고 켠다 (만든 사람의 기록을 빼는 데도 쓴다)
import { useEffect, useState } from "react";
import { setTrackingOff, trackingOff } from "../lib/track";

export default function TrackingSwitch() {
  const [off, setOff] = useState(false);
  useEffect(() => { setOff(trackingOff()); }, []);
  function flip() {
    setTrackingOff(!off);
    location.reload(); // 이미 불러온 스크립트까지 확실히 끄기 위해 새로 연다
  }
  return <p><button onClick={flip}>{off ? "이용 기록 다시 켜기" : "이 브라우저의 이용 기록 끄기"}</button>{off && " 지금 꺼져 있어요."}</p>;
}
