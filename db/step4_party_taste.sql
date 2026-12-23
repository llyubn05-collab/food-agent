-- 4단계 SQL: 같이 먹기(초대 링크 투표) + 취향 학습
-- 여러 번 실행해도 괜찮아요. (step3_report.sql을 먼저 실행해야 해요)

-- ═══ 같이 먹기 ═══
-- ① 표 세 개: 모임 / 후보 가게 / 투표
create table if not exists parties (
  id         uuid primary key default gen_random_uuid(),  -- 초대 링크에 들어가는 번호 (추측할 수 없게 무작위)
  title      text not null check (char_length(title) between 1 and 30),
  created_at timestamptz not null default now()
);
create table if not exists party_shops (
  party_id      uuid references parties(id) on delete cascade,
  restaurant_id integer references restaurants(id),
  primary key (party_id, restaurant_id)                   -- 같은 가게를 두 번 못 담는다
);
create table if not exists party_votes (
  party_id      uuid,
  restaurant_id integer,
  voter_id      text not null,
  nickname      text not null check (char_length(nickname) between 1 and 12),
  vote          smallint not null check (vote in (-1, 0, 1)),  -- 1 좋아요, 0 괜찮아요, -1 싫어요
  primary key (party_id, restaurant_id, voter_id),        -- 한 사람이 한 가게에 한 표
  foreign key (party_id, restaurant_id) references party_shops on delete cascade
);

-- ② 표는 웹에서 직접 못 읽고 못 쓰게 잠근다. 아래 함수로만 드나든다
alter table parties enable row level security;
alter table party_shops enable row level security;
alter table party_votes enable row level security;
revoke all on parties, party_shops, party_votes from anon, authenticated;

-- ③ 모임 만들기: 후보 2~6곳 → 초대 번호를 돌려준다
create or replace function create_party(party_title text, shop_ids integer[])
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  new_id uuid;
  n integer := (select count(distinct x) from unnest(shop_ids) x);
begin
  if n is null or n < 2 or n > 6 then
    raise exception '후보는 2곳에서 6곳까지 담을 수 있어요';
  end if;
  insert into parties (title) values (trim(party_title)) returning id into new_id;
  insert into party_shops select distinct new_id, x from unnest(shop_ids) x;
  return new_id;
end $$;

-- ④ 투표하기: votes 예시 {"12": 1, "345": -1}. 다시 투표하면 덮어쓴다
create or replace function vote_party(pid uuid, my_id text, my_name text, votes json)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if length(my_id) < 30 or length(my_id) > 40 then raise exception '투표자 정보가 올바르지 않아요'; end if;
  perform 1 from parties where id = pid and created_at > now() - interval '7 days' for update;
  if not found then raise exception '없는 모임이거나 투표 기간(7일)이 지났어요'; end if;
  if (select count(distinct voter_id) from party_votes where party_id = pid and voter_id <> my_id) >= 20 then
    raise exception '한 모임에는 20명까지 투표할 수 있어요';
  end if;
  insert into party_votes (party_id, restaurant_id, voter_id, nickname, vote)
  select pid, v.key::integer, my_id, trim(my_name), v.value::smallint
  from json_each_text(votes) v
  on conflict (party_id, restaurant_id, voter_id)
  do update set vote = excluded.vote, nickname = excluded.nickname;
end $$;

-- ⑤ 모임 보기: 후보별 표를 세어 "싫어요가 적은 순 → 좋아요가 많은 순"으로 정렬
--    한 명이라도 못 먹는 곳을 피하는 게 먼저라서 싫어요를 앞에 둔다
create or replace function party_view(pid uuid, my_id text)
returns json
language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'title',  p.title,
    'open',   p.created_at > now() - interval '7 days',
    'voters', (select coalesce(json_agg(n.nickname order by n.nickname), '[]')
               from (select voter_id, max(nickname) as nickname from party_votes
                     where party_id = pid group by voter_id) n),
    'my_name', (select max(nickname) from party_votes where party_id = pid and voter_id = my_id),
    'shops',  (select json_agg(s order by s.no, s.yes desc, s.name) from (
        select r.id, r.name, r.category, r.category_sub, r.road_address, r.lat, r.lon,
               r.good_price, r.good_price_menu, r.good_price_won, r.is_bar,
               count(*) filter (where v.vote = 1)  as yes,
               count(*) filter (where v.vote = 0)  as ok,
               count(*) filter (where v.vote = -1) as no,
               max(v.vote) filter (where v.voter_id = my_id) as mine
        from party_shops ps
        join restaurants r on r.id = ps.restaurant_id
        left join party_votes v on v.party_id = ps.party_id and v.restaurant_id = ps.restaurant_id
        where ps.party_id = pid
        group by r.id) s)
  )
  from parties p where p.id = pid;
$$;

-- ═══ 취향 학습 ═══
-- ⑥ 업종별 취향 점수: "이 업종 평균이 내 전체 평균보다 얼마나 높은가"
--    기록이 적으면 우연일 수 있어서 (n + 3)으로 나눠 0 쪽으로 당긴다 (축소 추정)
--    세부 업종으로 나누면 업종마다 기록이 한두 개뿐이라 대분류(한식, 일식 ...)로 묶는다
--    예: 평균보다 1점 높게 1번 → +0.25, 같은 점수로 9번 → +0.75
create or replace function my_taste(my_id text)
returns json
language sql stable security definer set search_path = public
as $$
  with mine as (
    select r.category as cat, t.price_per_person,
           (t.taste + t.visual + t.mood + t.price) / 4.0 as score
    from ratings t join restaurants r on r.id = t.restaurant_id
    where t.user_id = my_id and length(my_id) >= 30
  ),
  me as (select count(*) as n, avg(score) as mean from mine)
  select json_build_object(
    'n',       (select n from me),
    'mean',    (select round(mean, 1) from me),
    'usual_won', (select round(percentile_cont(0.5) within group (order by price_per_person)) from mine),
    'categories', (select coalesce(json_agg(c order by c.pref desc, c.n desc), '[]') from (
        select cat, count(*) as n, round(avg(score), 1) as average,
               round(sum(score - me.mean) / (count(*) + 3), 2) as pref
        from mine cross join me group by cat) c)
  );
$$;

-- ⑦ 내 취향 순 추천: 예상 점수가 높고 가까운 순
--    예상 점수 = 내 평균 + 업종 취향. 이미 먹어 본 가게는 그 가게에 준 점수를 절반 이상 반영
--    거리는 1km마다 0.5점을 뺀다
create or replace function nearby_for_me(
  my_id text, my_lat double precision, my_lon double precision,
  radius_m integer default 700, only_category text default null,
  exclude_bar boolean default false, only_good_price boolean default false,
  max_rows integer default 100
)
returns table (
  id integer, name text, category text, category_sub text,
  road_address text, phone text, lat double precision, lon double precision,
  years_open real, good_price boolean, good_price_menu text, good_price_won integer,
  is_bar boolean, distance_m integer,
  n_ratings bigint, overall numeric, taste numeric, visual numeric, mood numeric, price numeric,
  price_per_person numeric, expected numeric, my_visits bigint
)
language sql stable security definer set search_path = public
as $$
  with mine as (
    select t.restaurant_id, r.category as cat,
           (t.taste + t.visual + t.mood + t.price) / 4.0 as score
    from ratings t join restaurants r on r.id = t.restaurant_id
    where t.user_id = my_id and length(my_id) >= 30
  ),
  me as (select coalesce(avg(score), 3) as mean from mine),
  by_cat as (select cat, sum(score - me.mean) / (count(*) + 3) as pref
             from mine cross join me group by cat),
  by_shop as (select restaurant_id, count(*) as visits, sum(score) as total
              from mine group by restaurant_id),
  guess as (
    select n.*, coalesce(b.visits, 0) as visits,
           (coalesce(b.total, 0) + me.mean + coalesce(c.pref, 0)) / (coalesce(b.visits, 0) + 1) as g
    from nearby_restaurants(my_lat, my_lon, radius_m, only_category, exclude_bar, only_good_price, 10000) n
    cross join me
    left join by_cat c on c.cat = n.category
    left join by_shop b on b.restaurant_id = n.id
  )
  select g.id, g.name, g.category, g.category_sub, g.road_address, g.phone, g.lat, g.lon,
         g.years_open, g.good_price, g.good_price_menu, g.good_price_won, g.is_bar, g.distance_m,
         g.n_ratings, g.overall, g.taste, g.visual, g.mood, g.price, g.price_per_person,
         round(g.g, 1), g.visits
  from guess g
  order by g.g - 0.5 * g.distance_m / 1000.0 desc, g.distance_m
  limit least(max_rows, 200);
$$;

-- ⑧ 함수 실행 권한
revoke execute on function create_party(text, integer[]), vote_party(uuid, text, text, json),
  party_view(uuid, text), my_taste(text),
  nearby_for_me(text, double precision, double precision, integer, text, boolean, boolean, integer) from public;
grant execute on function create_party(text, integer[]), vote_party(uuid, text, text, json),
  party_view(uuid, text), my_taste(text),
  nearby_for_me(text, double precision, double precision, integer, text, boolean, boolean, integer)
  to anon, authenticated;

-- ⑨ 확인: 준비된_함수 = 5가 나오면 성공
select count(*) as 준비된_함수 from pg_proc
where proname in ('create_party', 'vote_party', 'party_view', 'my_taste', 'nearby_for_me');
