"use client";
// 네이버 지도에 가게를 핀으로 표시한다. 핀을 누르면 이름이 뜨고 아래 카드로 이동할 수 있다
// 키(Client ID)는 화면에 공개되는 값이라, 네이버 콘솔에 등록한 주소에서만 쓸 수 있게 되어 있다
import { labelOf } from "../lib/kinds";
import { useShopInfo } from "../lib/shopinfo";
import { useEffect, useRef, useState } from "react";

const KEY = process.env.NEXT_PUBLIC_NAVER_MAP_KEY;
let loading; // 지도 스크립트는 한 번만 불러온다

function loadNaver() {
  loading ??= new Promise((resolve, reject) => {
    window.navermap_authFailure = () => reject(new Error("네이버 지도 인증에 실패했어요. 콘솔의 Web 서비스 URL과 키를 확인해 주세요."));
    const script = document.createElement("script");
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${KEY}&callback=onNaverMapReady`;
    window.onNaverMapReady = () => resolve(window.naver.maps);
    script.onerror = () => reject(new Error("네이버 지도를 불러오지 못했어요."));
    document.head.append(script);
  });
  return loading;
}

export default function ShopMap({ place, rows, onPick }) {
  const box = useRef(null);
  const map = useRef(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState(null);
  const info = useShopInfo(rows.map((r) => r.id)); // 목록이 이미 물어본 답을 다시 쓴다

  useEffect(() => {
    let live = true;
    let markers = [];
    // 인증 실패는 지도가 만들어진 뒤에 알려 올 수도 있어서 따로 받는다
    window.navermap_authFailure = () => setError("네이버 지도 인증에 실패했어요. 콘솔의 Web 서비스 URL과 키를 확인해 주세요.");
    setPicked(null);
    loadNaver().then((maps) => {
      if (!live || !box.current) return;
      const here = new maps.LatLng(place.lat, place.lon);
      map.current ??= new maps.Map(box.current, { center: here, zoom: 16 });
      const bounds = new maps.LatLngBounds(here, here);
      markers = rows.filter((r) => r.lat != null && r.lon != null).map((r) => {
        const position = new maps.LatLng(r.lat, r.lon);
        bounds.extend(position);
        const marker = new maps.Marker({ map: map.current, position, title: info?.[r.id]?.name ?? r.name });
        maps.Event.addListener(marker, "click", () => setPicked(r));
        return marker;
      });
      if (markers.length) map.current.fitBounds(bounds); // 모든 핀이 보이게 확대 정도를 맞춘다
    }).catch((e) => live && setError(e.message));
    return () => { live = false; markers.forEach((m) => m.setMap(null)); };
  }, [place, rows, info]);

  if (error) return <p className="error">{error}</p>;
  return (
    <section>
      <div ref={box} className="shopmap" aria-label="가게 지도" />
      <p className="meta mapnote">
        {picked
          ? <><b>{info?.[picked.id]?.name ?? picked.name}</b> · {labelOf(picked, info?.[picked.id])} <button type="button" onClick={() => onPick(picked.id)}>카드 보기</button></>
          : "핀을 눌러 보세요."}
      </p>
    </section>
  );
}
