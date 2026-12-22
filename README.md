# 냐미밥 · 오늘 뭐 먹지?

관악구 공공데이터(서울시 인허가, 소상공인 상가정보, 착한가격업소)로 만든 "내 근처 식당" 추천 웹.

- 데이터: 영업 중 식당 5,693곳 → Supabase(PostgreSQL)
- 화면: Next.js, 위치(역 또는 내 위치) + 반경·업종·술집·착한가격 필터, 식당 특징 카드, 네이버지도 링크, 맛·비주얼·분위기·가격 평가
- 조회: DB 함수 `nearby_restaurants` (하버사인 거리), 평균 점수 뷰 `rating_summary`

## 로컬 실행
1. `.env.example`을 `.env.local`로 복사하고 Supabase URL·anon 키 입력
2. `npm install` → `npm run dev`
