// 휴대폰 홈 화면에 추가하면 앱처럼 주소창 없이 열리게 하는 설정
export default function manifest() {
  return {
    name: "오늘 뭐 먹지",
    short_name: "오늘 뭐 먹지",
    lang: "ko",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFBEF",
    theme_color: "#FFD84D",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
