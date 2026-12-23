-- 3단계 SQL: 식사 기록(날짜·먹은 방식) + 월간 리포트 + 내 기록 보호
-- SQL Editor에 붙여 넣고 Run 한 번이면 돼요. 여러 번 실행해도 괜찮아요.

-- ① ratings에 열 두 개 추가: 언제 먹었는지, 어떻게 먹었는지
alter table ratings add column if not exists eaten_on date not null
  default (now() at time zone 'Asia/Seoul')::date;
alter table ratings add column if not exists mode text not null default 'dine_in'
  check (mode in ('dine_in', 'delivery'));

-- ② 보호: 웹의 공개 키로는 점수와 가격만 읽을 수 있게 한다
--    (누가, 언제 먹었는지와 메모는 아무나 못 읽음)
revoke select on ratings from anon, authenticated;
grant select (id, restaurant_id, taste, visual, mood, price, price_per_person)
  on ratings to anon, authenticated;

-- ③ 월간 리포트: 내 코드(my_id)를 아는 사람만 자기 기록을 볼 수 있다
create or replace function monthly_report(my_id text, any_day date)
returns json
language sql stable
security definer                 -- ②에서 막은 열을 이 함수 안에서만 읽는다
set search_path = public
as $$
  with mine as (                  -- 내 기록 전체 + 식당 이름과 업종 (JOIN)
    select t.*, r.name, coalesce(r.category_sub, r.category) as cat,
           round((t.taste + t.visual + t.mood + t.price) / 4.0, 1) as overall
    from ratings t join restaurants r on r.id = t.restaurant_id
    where t.user_id = my_id and length(my_id) >= 30
  ),
  this_month as (
    select * from mine
    where date_trunc('month', eaten_on) = date_trunc('month', any_day)
  ),
  last_month as (
    select * from mine
    where date_trunc('month', eaten_on) = date_trunc('month', any_day) - interval '1 month'
  )
  select json_build_object(
    'meals',      (select count(*) from this_month),
    'total',      (select coalesce(sum(price_per_person), 0) from this_month),
    'average',    (select round(avg(price_per_person)) from this_month),
    'no_price',   (select count(*) from this_month where price_per_person is null),
    'last_total', (select coalesce(sum(price_per_person), 0) from last_month),
    'by_category', (select coalesce(json_agg(c), '[]') from (
        select cat, count(*) as meals, coalesce(sum(price_per_person), 0) as won
        from this_month group by cat order by won desc, meals desc) c),
    'by_mode',    (select coalesce(json_agg(m), '[]') from (
        select mode, count(*) as meals, coalesce(sum(price_per_person), 0) as won
        from this_month group by mode order by mode desc) m),
    'records',    (select coalesce(json_agg(x), '[]') from (
        select id, name, cat, eaten_on, mode, overall, price_per_person as won
        from this_month order by eaten_on desc, id desc) x)
  );
$$;
revoke execute on function monthly_report(text, date) from public;
grant execute on function monthly_report(text, date) to anon, authenticated;

-- ④ 확인: 숫자 하나가 나오면 성공
select count(*) as 지금까지_평가수 from ratings;
