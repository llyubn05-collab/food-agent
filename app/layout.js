import "./globals.css";
import Analytics from "../components/Analytics";

export const metadata = {
  metadataBase: new URL("https://food-agent-beta.vercel.app"),
  title: "오늘 뭐 먹지 · 관악",
  description: "서울대입구, 신림, 낙성대 근처에서 오늘 갈 식당을 골라 줘요",
  appleWebApp: { title: "오늘 뭐 먹지" }, // 아이폰 홈 화면에 추가했을 때의 이름
  openGraph: { images: "/share.png" }, // 링크를 보냈을 때 나오는 그림
};

export const viewport = { themeColor: "#FFD84D" };

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body><Analytics />{children}</body>
    </html>
  );
}
