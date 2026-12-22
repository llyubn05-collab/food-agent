// 카카오톡 같은 곳에 초대 링크를 붙이면 미리 보기에 나오는 말
const title = "어디서 먹을지 투표해 줘";
const description = "앱 설치나 가입 없이 별명만 쓰면 돼요. 냐미밥 · 오늘 뭐 먹지?";
export const metadata = { title, description, openGraph: { title, description, images: "/share-nyamibap.png" }, robots: { index: false } };

export default function PartyLayout({ children }) {
  return children;
}
