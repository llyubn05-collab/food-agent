-- 5단계 SQL: 여러 사람이 같이 쓰기 (내 점수 구분, AI 사용 횟수, 내 기록 삭제)
-- SQL Editor에 붙여 넣고 Run 한 번이면 돼요. 여러 번 실행해도 괜찮아요.

-- ⓪ 배달·포장 확인 기능은 빼기로 해서, 이전 버전을 실행했다면 그때 만든 것을 지운다
drop function if exists check_shop(text, integer, text, boolean);
drop function if exists service_shop_ids(text);
drop function if exists shop_extra(integer[], text);
drop view if exists shop_service;
drop table if exists shop_checks;

-- ① AI 사용 횟수 표: 하루에 한 사람이 몇 번 추천받았는지
create table if not exists ai_usage (
  user_id text not null,
  day     date not null,
  used    integer not null default 0,
  primary key (user_id, day)
);
alter table ai_usage enable row level security;
revoke all on ai_usage from anon, authenticated;

-- ② 화면에 보이는 가게들에 내가 준 점수
create or replace function shop_extra(shop_ids integer[], my_id text)
returns table (id integer, my_score numeric, my_visits bigint)
language sql stable security definer set search_path = public
as $$
  select restaurant_id, round(avg((taste + visual + mood + price) / 4.0), 1), count(*)
  from ratings
  where restaurant_id = any(shop_ids) and user_id = my_id and length(my_id) >= 30
  group by restaurant_id;
$$;

-- ③ AI 추천 한 번 쓰기: 남은 횟수를 돌려준다. 다 썼으면 -1
create or replace function use_ai(my_id text, daily_limit integer)
returns integer
language plpgsql security definer set search_path = public
as $$
declare n integer;
begin
  if my_id is null or length(my_id) < 30 or length(my_id) > 40 then return -1; end if;
  insert into ai_usage as a (user_id, day, used)
  values (my_id, (now() at time zone 'Asia/Seoul')::date, 1)
  on conflict (user_id, day) do update set used = a.used + 1 where a.used < daily_limit
  returning used into n;                          -- 한도에 걸리면 바뀐 줄이 없어서 n은 비어 있다
  return case when n is null then -1 else daily_limit - n end;
end $$;

-- ④ 내 기록 모두 지우기
create or replace function delete_my_data(my_id text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if length(my_id) < 30 then raise exception '사용자 정보가 올바르지 않아요'; end if;
  delete from ratings where user_id = my_id;
  delete from party_votes where voter_id = my_id;
  delete from ai_usage where user_id = my_id;
end $$;

-- ⑤ 함수 실행 권한
revoke execute on function shop_extra(integer[], text), use_ai(text, integer), delete_my_data(text) from public;
grant execute on function shop_extra(integer[], text), use_ai(text, integer), delete_my_data(text) to anon, authenticated;

-- ⑥ 확인: 준비된_함수 = 3이 나오면 성공
select count(*) as 준비된_함수 from pg_proc
where proname in ('shop_extra', 'use_ai', 'delete_my_data');
