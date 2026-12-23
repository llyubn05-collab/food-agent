-- 2단계 SQL: 보안 규칙 + "내 근처 식당" 조회 함수 + 평점 요약
-- SQL Editor에 붙여 넣고 Run 한 번이면 돼요.

-- ① 보안(RLS): 웹에서 쓰는 공개 키로는 식당은 '읽기'만, 평가는 '읽기+추가'만 가능하게
alter table restaurants enable row level security;
alter table ratings enable row level security;
create policy "누구나 식당 읽기" on restaurants for select using (true);
create policy "누구나 평가 읽기" on ratings for select using (true);
create policy "누구나 평가 추가" on ratings for insert with check (true);

-- ② 식당별 평균 점수 (ratings를 식당 단위로 묶기)
create or replace view rating_summary
with (security_invoker = true) as
select restaurant_id,
       count(*)                     as n_ratings,
       round(avg(taste), 1)         as taste,
       round(avg(visual), 1)        as visual,
       round(avg(mood), 1)          as mood,
       round(avg(price), 1)         as price,
       round(avg((taste + visual + mood + price) / 4.0), 1) as overall,
       round(avg(price_per_person)) as price_per_person
from ratings
group by restaurant_id;

-- ③ 내 위치(위도·경도)에서 반경 안 식당을 가까운 순(또는 점수 순)으로
--    거리 계산: 하버사인 공식 (지구를 구로 보고 두 점 사이 거리, 단위 m)
create or replace function nearby_restaurants(
  my_lat double precision,
  my_lon double precision,
  radius_m integer default 700,
  only_category text default null,     -- 예: '한식', null이면 전체
  exclude_bar boolean default false,
  only_good_price boolean default false,
  max_rows integer default 100,
  sort_by text default 'distance'      -- 'distance'(가까운 순) 또는 'score'(내 점수 높은 순)
)
returns table (
  id integer, name text, category text, category_sub text,
  road_address text, phone text, lat double precision, lon double precision,
  years_open real, good_price boolean, good_price_menu text, good_price_won integer,
  is_bar boolean, distance_m integer,
  n_ratings bigint, overall numeric, taste numeric, visual numeric, mood numeric, price numeric,
  price_per_person numeric
)
language sql stable
as $$
  select * from (
    select r.id, r.name, r.category, r.category_sub, r.road_address, r.phone, r.lat, r.lon,
           r.years_open, r.good_price, r.good_price_menu, r.good_price_won, r.is_bar,
           round(2 * 6371000 * asin(sqrt(
             power(sin(radians(r.lat - my_lat) / 2), 2) +
             cos(radians(my_lat)) * cos(radians(r.lat)) *
             power(sin(radians(r.lon - my_lon) / 2), 2)
           )))::integer as distance_m,
           s.n_ratings, s.overall, s.taste, s.visual, s.mood, s.price, s.price_per_person
    from restaurants r
    left join rating_summary s on s.restaurant_id = r.id
    where r.lat is not null
      and (only_category is null or r.category = only_category)
      and (not exclude_bar or not r.is_bar)
      and (not only_good_price or r.good_price)
  ) t
  where t.distance_m <= radius_m
  order by case when sort_by = 'score' then t.overall end desc nulls last,
           t.distance_m
  limit max_rows;
$$;

-- ④ 잘 되는지 확인: 서울대입구역 근처 500m 착한가격업소
select name, category, distance_m, good_price_menu, good_price_won
from nearby_restaurants(37.4812, 126.9527, 500, null, false, true);
