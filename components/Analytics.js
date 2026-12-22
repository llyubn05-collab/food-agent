"use client";
// GA4 스크립트를 불러온다 (실제 사이트 주소이고, 이 브라우저가 기록을 끄지 않았을 때만)
import { useEffect } from "react";
import { safeUrl, trackingOff } from "../lib/track";

const ID = "G-2QTFW2KYJF"; // 페이지에 그대로 드러나는 공개 번호라 코드에 적는다
const HOST = "food-agent-beta.vercel.app"; // 내 컴퓨터나 미리보기 주소에서 시험한 기록이 섞이지 않게 한다

export default function Analytics() {
  useEffect(() => {
    if (location.hostname !== HOST || window.gtag || trackingOff()) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", ID, {
      page_location: safeUrl(location.href),
      page_referrer: safeUrl(document.referrer),
      allow_google_signals: false,          // 광고용 기능은 쓰지 않는다
      allow_ad_personalization_signals: false,
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
    document.head.append(script);
  }, []);
  return null;
}
