-- =============================================================
--  우리 노트 · Supabase 스키마
--  Supabase Dashboard > SQL Editor 에 붙여넣고 한 번 실행하세요.
--  (여러 번 실행해도 안전하도록 작성했습니다)
--
--  테이블 4개 : shopping_items(장보기) / todos(할 일) / events(일정) / notes(메모)
--  방 구분    : room_code (앱의 '초대 코드')
--  RLS        : 요청 헤더 x-room-code 로 방을 구분
--  Realtime   : postgres_changes (4개 테이블)
-- =============================================================

create extension if not exists pgcrypto;

-- -------------------------------------------------------------
-- 0. 공통 함수
-- -------------------------------------------------------------

-- 요청 헤더의 방 코드 (supabase-js 가 모든 요청에 x-room-code 를 붙입니다)
create or replace function public.room_code_from_header()
returns text
language sql
stable
as $$
  select nullif(current_setting('request.headers', true)::jsonb ->> 'x-room-code', '')
$$;

-- updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -------------------------------------------------------------
-- 1. 장보기
-- -------------------------------------------------------------
create table if not exists public.shopping_items (
  id          uuid primary key default gen_random_uuid(),
  room_code   text not null,
  title       text not null check (char_length(title) between 1 and 120),
  category    text default '기타',
  qty         text default '',
  memo        text default '',
  done        boolean not null default false,
  done_at     timestamptz,
  created_by  text default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists shopping_items_room_idx on public.shopping_items (room_code, created_at desc);

-- -------------------------------------------------------------
-- 2. 할 일
-- -------------------------------------------------------------
create table if not exists public.todos (
  id          uuid primary key default gen_random_uuid(),
  room_code   text not null,
  title       text not null check (char_length(title) between 1 and 200),
  memo        text default '',
  assignee    text default '',                       -- 담당자 이름 ('' = 지정 안 함)
  due_date    date,
  repeat      text not null default 'none'
              check (repeat in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  done        boolean not null default false,
  done_at     timestamptz,
  created_by  text default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists todos_room_idx on public.todos (room_code, due_date);
create index if not exists todos_done_idx on public.todos (room_code, done);

-- -------------------------------------------------------------
-- 3. 일정(달력)
-- -------------------------------------------------------------
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  room_code   text not null,
  title       text not null check (char_length(title) between 1 and 200),
  memo        text default '',
  start_date  date not null,
  end_date    date,
  all_day     boolean not null default true,
  start_time  time,
  end_time    time,                                  -- 종료 시간 (선택)
  location    text default '',                       -- 장소 ('' = 없음)
  important   boolean not null default false,
  created_by  text default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint events_date_order check (end_date is null or end_date >= start_date)
);

-- 이미 events 테이블을 만들어 둔 프로젝트를 위한 보강 (종료 시간 · 장소)
alter table public.events add column if not exists end_time time;
alter table public.events add column if not exists location text default '';

create index if not exists events_room_idx on public.events (room_code, start_date);

-- -------------------------------------------------------------
-- 4. 메모
-- -------------------------------------------------------------
create table if not exists public.notes (
  id          uuid primary key default gen_random_uuid(),
  room_code   text not null,
  title       text default '',
  body        text default '',
  pinned      boolean not null default false,
  created_by  text default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists notes_room_idx on public.notes (room_code, pinned desc, updated_at desc);

-- -------------------------------------------------------------
-- 5. updated_at 트리거
-- -------------------------------------------------------------
drop trigger if exists shopping_items_touch on public.shopping_items;
create trigger shopping_items_touch before update on public.shopping_items
  for each row execute function public.touch_updated_at();

drop trigger if exists todos_touch on public.todos;
create trigger todos_touch before update on public.todos
  for each row execute function public.touch_updated_at();

drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

drop trigger if exists notes_touch on public.notes;
create trigger notes_touch before update on public.notes
  for each row execute function public.touch_updated_at();

-- -------------------------------------------------------------
-- 6. RLS (행 수준 보안)
--   · 쓰기(insert/update/delete) : 요청 헤더의 방 코드와 같은 행만
--   · 읽기(select)               : Realtime 은 요청 헤더를 볼 수 없어서
--                                  헤더가 없으면 통과시키고, 헤더가 있으면 방 코드로 제한
--   · 방 코드는 비밀번호처럼 길고 추측하기 어렵게 쓰세요.
-- -------------------------------------------------------------
alter table public.shopping_items enable row level security;
alter table public.todos          enable row level security;
alter table public.events         enable row level security;
alter table public.notes          enable row level security;

-- 장보기
drop policy if exists "shopping read"  on public.shopping_items;
drop policy if exists "shopping write" on public.shopping_items;
drop policy if exists "shopping update" on public.shopping_items;
drop policy if exists "shopping delete" on public.shopping_items;

create policy "shopping read" on public.shopping_items
  for select to anon, authenticated
  using (
    public.room_code_from_header() is null
    or room_code = public.room_code_from_header()
  );

create policy "shopping write" on public.shopping_items
  for insert to anon, authenticated
  with check (room_code = public.room_code_from_header());

create policy "shopping update" on public.shopping_items
  for update to anon, authenticated
  using (room_code = public.room_code_from_header())
  with check (room_code = public.room_code_from_header());

create policy "shopping delete" on public.shopping_items
  for delete to anon, authenticated
  using (room_code = public.room_code_from_header());

-- 할 일
drop policy if exists "todos read"   on public.todos;
drop policy if exists "todos write"  on public.todos;
drop policy if exists "todos update" on public.todos;
drop policy if exists "todos delete" on public.todos;

create policy "todos read" on public.todos
  for select to anon, authenticated
  using (
    public.room_code_from_header() is null
    or room_code = public.room_code_from_header()
  );

create policy "todos write" on public.todos
  for insert to anon, authenticated
  with check (room_code = public.room_code_from_header());

create policy "todos update" on public.todos
  for update to anon, authenticated
  using (room_code = public.room_code_from_header())
  with check (room_code = public.room_code_from_header());

create policy "todos delete" on public.todos
  for delete to anon, authenticated
  using (room_code = public.room_code_from_header());

-- 일정
drop policy if exists "events read"   on public.events;
drop policy if exists "events write"  on public.events;
drop policy if exists "events update" on public.events;
drop policy if exists "events delete" on public.events;

create policy "events read" on public.events
  for select to anon, authenticated
  using (
    public.room_code_from_header() is null
    or room_code = public.room_code_from_header()
  );

create policy "events write" on public.events
  for insert to anon, authenticated
  with check (room_code = public.room_code_from_header());

create policy "events update" on public.events
  for update to anon, authenticated
  using (room_code = public.room_code_from_header())
  with check (room_code = public.room_code_from_header());

create policy "events delete" on public.events
  for delete to anon, authenticated
  using (room_code = public.room_code_from_header());

-- 메모
drop policy if exists "notes read"   on public.notes;
drop policy if exists "notes write"  on public.notes;
drop policy if exists "notes update" on public.notes;
drop policy if exists "notes delete" on public.notes;

create policy "notes read" on public.notes
  for select to anon, authenticated
  using (
    public.room_code_from_header() is null
    or room_code = public.room_code_from_header()
  );

create policy "notes write" on public.notes
  for insert to anon, authenticated
  with check (room_code = public.room_code_from_header());

create policy "notes update" on public.notes
  for update to anon, authenticated
  using (room_code = public.room_code_from_header())
  with check (room_code = public.room_code_from_header());

create policy "notes delete" on public.notes
  for delete to anon, authenticated
  using (room_code = public.room_code_from_header());

-- -------------------------------------------------------------
-- 7. 권한 (Supabase 기본값과 같지만 명시)
-- -------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.shopping_items to anon, authenticated;
grant select, insert, update, delete on public.todos          to anon, authenticated;
grant select, insert, update, delete on public.events         to anon, authenticated;
grant select, insert, update, delete on public.notes          to anon, authenticated;

-- -------------------------------------------------------------
-- 8. Realtime 활성화
--   · DELETE 이벤트에도 room_code 가 실려야 필터가 동작하므로 REPLICA IDENTITY FULL
-- -------------------------------------------------------------
alter table public.shopping_items replica identity full;
alter table public.todos          replica identity full;
alter table public.events         replica identity full;
alter table public.notes          replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shopping_items'
  ) then
    execute 'alter publication supabase_realtime add table public.shopping_items';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'todos'
  ) then
    execute 'alter publication supabase_realtime add table public.todos';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    execute 'alter publication supabase_realtime add table public.events';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notes'
  ) then
    execute 'alter publication supabase_realtime add table public.notes';
  end if;
end $$;

-- =============================================================
-- 참고
--  · 더 강한 보안이 필요하면(읽기도 헤더로만 허용) 아래처럼 select 정책을 바꿀 수 있습니다.
--    단, Realtime 은 요청 헤더를 볼 수 없어 실시간 수신이 동작하지 않습니다.
--    → 실시간이 필요 없다면 사용하세요.
--
--    drop policy "shopping read" on public.shopping_items;
--    create policy "shopping read" on public.shopping_items
--      for select to anon, authenticated
--      using (room_code = public.room_code_from_header());
--    (todos / events / notes 도 같은 방식)
--
--  · 방을 완전히 지우려면:
--    delete from public.shopping_items where room_code = 'K7QM-4XPB';
--    (todos / events / notes 도 동일)
-- =============================================================
