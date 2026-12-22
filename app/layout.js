import "./globals.css";
import Analytics from "../components/Analytics";

export const metadata = {
  title: "오늘 뭐 먹지 · 관악",
  description: "관악구 공공데이터로 만든 내 근처 식당 추천",
};

export const viewport = { themeColor: "#FFD84D" };

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body><Analytics />{children}</body>
    </html>
  );
}
