import "./globals.css";
import Analytics from "../components/Analytics";

export const metadata = {
  metadataBase: new URL("https://food-agent-beta.vercel.app"),
  title: "오늘 뭐 먹지? 관악구 맛집 추천 서비스",
  description: "서울대입구, 봉천, 낙성대에서 뭐 먹을지 고민될 때 같이 골라 줄게요!",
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
