// 네이버 키가 있는지만 화면에 알려 준다 (키 자체는 절대 넣지 않는다). 없으면 블로그 버튼은 네이버로 바로 이동한다
export default {
  env: { NEXT_PUBLIC_BLOG_INLINE: process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET ? "1" : "" },
};
