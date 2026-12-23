-- 1) 식당 표: 공공데이터로 만든 관악구 영업 중 식당 (CSV로 채움)
create table restaurants (
  id              integer primary key,   -- 우리가 붙인 번호
  name            text not null,         -- 가게 이름
  license_type    text,                  -- 일반음식점 / 휴게음식점
  category        text,                  -- 인허가 업태 (한식, 일식 ...)
  category_mid    text,                  -- 상가정보 중분류 (매칭된 곳만)
  category_sub    text,                  -- 상가정보 소분류 (매칭된 곳만)
  road_address    text,
  jibun_address   text,
  phone           text,
  lat             double precision,      -- 위도
  lon             double precision,      -- 경도
  opened_on       date,                  -- 인허가일
  years_open      real,                  -- 인허가 후 연수
  good_price      boolean default false, -- 착한가격업소 여부
  good_price_menu text,
  good_price_won  integer,
  is_bar          boolean default false, -- 주점 여부
  area_m2         real                   -- 매장 면적
);

-- 2) 평가 표: 내가 남기는 점수 (웹에서 저장)
create table ratings (
  id            bigint generated always as identity primary key,
  restaurant_id integer not null references restaurants(id),
  user_id       text not null,           -- 1단계는 익명 ID
  taste         smallint check (taste between 1 and 5),     -- 맛
  visual        smallint check (visual between 1 and 5),    -- 비주얼
  mood          smallint check (mood between 1 and 5),      -- 분위기
  price         smallint check (price between 1 and 5),     -- 가격
  price_per_person integer,              -- 1인 가격(원), 선택
  memo          text,
  created_at    timestamptz default now()
);

-- 3) 자주 쓰는 조회를 빠르게: 좌표, 평가의 식당 번호
create index on restaurants (lat, lon);
create index on ratings (restaurant_id);
