-- 6단계 SQL: 또가자·쏘쏘·별로 기록과 메모, 내 취향, 오늘 다른 사람들이 고른 곳
-- SQL Editor에 붙여 넣고 Run 한 번이면 돼요. 여러 번 실행해도 괜찮아요.

-- ① 표 세 개. 웹에서 직접 못 읽고 못 쓰게 잠그고, 아래 함수로만 드나든다
create table if not exists shop_notes (            -- 또가자(1) / 쏘쏘(0) / 별로(-1)와 이유 메모
  id            bigint generated always as identity primary key,
  user_id       text not null,
  restaurant_id integer references restaurants(id), -- 우리 목록에 없는 가게는 비워 두고 이름만 적는다
  name          text not null check (char_length(name) between 1 and 60),
  verdict       smallint not null check (verdict in (-1, 0, 1)),
  memo          text check (char_length(memo) <= 200),
  updated_at    timestamptz not null default now(),
  unique (user_id, restaurant_id)
);
create unique index if not exists shop_notes_by_name on shop_notes (user_id, name) where restaurant_id is null;
create table if not exists user_prefs (            -- 좋아하는 음식(좋아하는 순서)과 중요하게 보는 점
  user_id    text primary key,
  foods      text[] not null default '{}',
  matters    text[] not null default '{}',
  updated_at timestamptz not null default now()
);
create table if not exists daily_picks (           -- 누가 어느 날 어떤 가게를 골랐는지 (한 사람이 한 가게에 하루 한 번)
  day           date not null,
  restaurant_id integer not null references restaurants(id),
  user_id       text not null,
  primary key (day, restaurant_id, user_id)
);
alter table shop_notes enable row level security;
alter table user_prefs enable row level security;
alter table daily_picks enable row level security;
revoke all on shop_notes, user_prefs, daily_picks from anon, authenticated;

-- ② 서비스 점수 추가 (안 적어도 된다)
alter table ratings add column if not exists service smallint check (service between 1 and 5);
grant select (service) on ratings to anon, authenticated;
create or replace view rating_summary
with (security_invoker = true) as
select restaurant_id,
       count(*)                     as n_ratings,
       round(avg(taste), 1)         as taste,
       round(avg(visual), 1)        as visual,
       round(avg(mood), 1)          as mood,
       round(avg(price), 1)         as price,
       round(avg((taste + visual + mood + price) / 4.0), 1) as overall,
       round(avg(price_per_person)) as price_per_person,
       round(avg(service), 1)       as service
from ratings
group by restaurant_id;

-- ③ 가게를 골랐다고 표시 (지도 열기, 후보 담기, 또가자)
create or replace function pick_shop(my_id text, shop_id integer)
returns void
language plpgsql security definer set search_path = public
as $$
declare today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if my_id is null or length(my_id) < 30 or length(my_id) > 40 then return; end if;
  if (select count(*) from daily_picks where day = today and user_id = my_id) >= 30 then return; end if;
  insert into daily_picks values (today, shop_id, my_id) on conflict do nothing;
  delete from daily_picks where day < today - 30;  -- 한 달 지난 기록은 지운다
end $$;

-- ④ 오늘 다른 사람들이 고른 곳: 나를 뺀 사람 수가 많은 순. 누가 골랐는지는 알려 주지 않는다
create or replace function popular_today(my_id text)
returns table (id integer, name text, category text, category_sub text, people bigint)
language sql stable security definer set search_path = public
as $$
  select r.id, r.name, r.category, r.category_sub, count(*)
  from daily_picks p join restaurants r on r.id = p.restaurant_id
  where p.day = (now() at time zone 'Asia/Seoul')::date and p.user_id is distinct from my_id
  group by r.id order by count(*) desc, r.name limit 10;
$$;

-- ⑤ 기록 저장. 같은 가게를 다시 저장하면 덮어쓴다
create or replace function save_note(my_id text, shop_id integer, shop_name text, my_verdict integer, my_memo text)
returns void
language plpgsql security definer set search_path = public
as $$
declare the_name text := trim(shop_name);
begin
  if my_id is null or length(my_id) < 30 or length(my_id) > 40 then raise exception '사용자 정보가 올바르지 않아요'; end if;
  if (select count(*) from shop_notes where user_id = my_id) >= 500 then raise exception '500곳까지 저장할 수 있어요'; end if;
  if shop_id is not null then
    select r.name into the_name from restaurants r where r.id = shop_id;
    insert into shop_notes (user_id, restaurant_id, name, verdict, memo)
    values (my_id, shop_id, the_name, my_verdict, nullif(trim(my_memo), ''))
    on conflict (user_id, restaurant_id)
    do update set verdict = excluded.verdict, memo = excluded.memo, updated_at = now();
    if my_verdict = 1 then perform pick_shop(my_id, shop_id); end if;
  else
    insert into shop_notes (user_id, name, verdict, memo)
    values (my_id, the_name, my_verdict, nullif(trim(my_memo), ''))
    on conflict (user_id, name) where restaurant_id is null
    do update set verdict = excluded.verdict, memo = excluded.memo, updated_at = now();
  end if;
end $$;

create or replace function remove_note(my_id text, note_id bigint)
returns void
language sql security definer set search_path = public
as $$ delete from shop_notes where id = note_id and user_id = my_id and length(my_id) >= 30; $$;

create or replace function my_notes(my_id text)
returns table (note_id bigint, id integer, name text, category text, category_sub text,
               lat double precision, lon double precision, verdict smallint, memo text, updated_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select n.id, r.id, coalesce(r.name, n.name), r.category, r.category_sub, r.lat, r.lon, n.verdict, n.memo, n.updated_at
  from shop_notes n left join restaurants r on r.id = n.restaurant_id
  where n.user_id = my_id and length(my_id) >= 30
  order by n.updated_at desc, n.id desc;
$$;

-- ⑥ 내 취향 저장과 읽기
create or replace function save_prefs(my_id text, my_foods text[], my_matters text[])
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if my_id is null or length(my_id) < 30 or length(my_id) > 40 then raise exception '사용자 정보가 올바르지 않아요'; end if;
  if cardinality(my_foods) > 10 or cardinality(my_matters) > 10
     or exists (select 1 from unnest(my_foods || my_matters) x where char_length(x) > 20) then
    raise exception '취향은 10개까지 고를 수 있어요';
  end if;
  insert into user_prefs values (my_id, my_foods, my_matters)
  on conflict (user_id) do update set foods = excluded.foods, matters = excluded.matters, updated_at = now();
end $$;

create or replace function my_prefs(my_id text)
returns json
language sql stable security definer set search_path = public
as $$ select json_build_object('foods', foods, 'matters', matters) from user_prefs where user_id = my_id and length(my_id) >= 30; $$;

-- ⑦ 화면에 보이는 가게들에 내 점수와 또가자 표시를 붙인다
drop function if exists shop_extra(integer[], text);
create function shop_extra(shop_ids integer[], my_id text)
returns table (id integer, my_score numeric, my_visits bigint, my_verdict smallint, my_memo text)
language sql stable security definer set search_path = public
as $$
  select x.id, t.score, coalesce(t.visits, 0), n.verdict, n.memo
  from unnest(shop_ids) as x(id)
  left join (select restaurant_id, round(avg((taste + visual + mood + price) / 4.0), 1) as score, count(*) as visits
             from ratings where user_id = my_id group by restaurant_id) t on t.restaurant_id = x.id
  left join shop_notes n on n.restaurant_id = x.id and n.user_id = my_id
  where length(my_id) >= 30 and (t.score is not null or n.verdict is not null);
$$;

-- ⑧ 취향 계산에 또가자도 넣는다. 점수가 없는 가게만 또가자 4.5점, 쏘쏘 3점, 별로 1.5점으로 본다
create or replace function taste_scores(my_id text)
returns table (restaurant_id integer, cat text, won integer, score numeric)
language sql stable security definer set search_path = public
as $$
  select t.restaurant_id, r.category, t.price_per_person, (t.taste + t.visual + t.mood + t.price) / 4.0
  from ratings t join restaurants r on r.id = t.restaurant_id
  where t.user_id = my_id and length(my_id) >= 30
  union all
  select n.restaurant_id, r.category, null, 3 + 1.5 * n.verdict
  from shop_notes n join restaurants r on r.id = n.restaurant_id
  where n.user_id = my_id and length(my_id) >= 30
    and not exists (select 1 from ratings t where t.user_id = my_id and t.restaurant_id = n.restaurant_id);
$$;

create or replace function my_taste(my_id text)
returns json
language sql stable security definer set search_path = public
as $$
  with mine as (select * from taste_scores(my_id)),
  me as (select count(*) as n, avg(score) as mean from mine)
  select json_build_object(
    'n',       (select n from me),
    'mean',    (select round(mean, 1) from me),
    'usual_won', (select round(percentile_cont(0.5) within group (order by won)) from mine),
    'categories', (select coalesce(json_agg(c order by c.pref desc, c.n desc), '[]') from (
        select cat, count(*) as n, round(avg(score), 1) as average,
               round(sum(score - me.mean) / (count(*) + 3), 2) as pref
        from mine cross join me group by cat) c)
  );
$$;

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
  with mine as (select * from taste_scores(my_id)),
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
  limit least(max_rows, 1000);
$$;

-- ⑨ 내 기록 모두 지우기에 새 표도 넣는다
create or replace function delete_my_data(my_id text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if length(my_id) < 30 then raise exception '사용자 정보가 올바르지 않아요'; end if;
  delete from ratings where user_id = my_id;
  delete from party_votes where voter_id = my_id;
  delete from ai_usage where user_id = my_id;
  delete from shop_notes where user_id = my_id;
  delete from user_prefs where user_id = my_id;
  delete from daily_picks where user_id = my_id;
end $$;

-- ⑩ 함수 실행 권한. taste_scores는 다른 함수 안에서만 쓴다
revoke execute on function pick_shop(text, integer), popular_today(text), save_note(text, integer, text, integer, text),
  remove_note(text, bigint), my_notes(text), save_prefs(text, text[], text[]), my_prefs(text), shop_extra(integer[], text),
  taste_scores(text) from public, anon, authenticated;
grant execute on function pick_shop(text, integer), popular_today(text), save_note(text, integer, text, integer, text),
  remove_note(text, bigint), my_notes(text), save_prefs(text, text[], text[]), my_prefs(text), shop_extra(integer[], text)
  to anon, authenticated;

-- ⑪ 확인: 준비된_함수 = 7이 나오면 성공
select count(*) as 준비된_함수 from pg_proc
where proname in ('pick_shop', 'popular_today', 'save_note', 'remove_note', 'my_notes', 'save_prefs', 'my_prefs');
notify pgrst, 'reload schema';
