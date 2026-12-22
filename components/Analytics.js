"use client";
// GA4 스크립트를 불러온다 (측정 ID가 있고, 이 브라우저가 기록을 끄지 않았을 때만)
import { useEffect } from "react";
import { safeUrl, trackingOff } from "../lib/track";

const ID = process.env.NEXT_PUBLIC_GA_ID;

export default function Analytics() {
  useEffect(() => {
    if (!ID || window.gtag || trackingOff()) return;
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
