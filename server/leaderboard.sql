-- Рейтинг игроков «Заправка у трассы» для Supabase (PostgreSQL).
-- Выполните целиком в Supabase → SQL Editor → New query → Run.

create table if not exists public.scores (
  id         text primary key check (char_length(id) between 3 and 64),
  name       text not null default '' check (char_length(name) <= 32),
  station    text not null check (char_length(station) between 2 and 24),
  score      bigint not null default 0 check (score >= 0),
  updated_at timestamptz not null default now()
);
create index if not exists scores_score_idx on public.scores (score desc);

-- Читать могут все, писать напрямую — никто (только через функцию ниже)
alter table public.scores enable row level security;
drop policy if exists "scores read" on public.scores;
create policy "scores read" on public.scores for select using (true);
revoke insert, update, delete on public.scores from anon, authenticated;
grant select on public.scores to anon, authenticated;

-- Отправка результата с простыми проверками:
-- название — только буквы, цифры, пробел и дефис; счёт не уменьшается;
-- рост счёта ограничен по времени, чтобы нельзя было сразу прислать миллиард.
create or replace function public.submit_score(p_id text, p_name text, p_station text, p_score bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  old_row public.scores%rowtype;
  allowed bigint;
begin
  if p_id is null or char_length(p_id) < 3 or char_length(p_id) > 64 then raise exception 'bad id'; end if;
  if p_station is null or p_station !~ '^[A-Za-zА-Яа-яЁё0-9 .«»"-]{2,20}$' then raise exception 'bad station'; end if;
  if p_score is null or p_score < 0 then raise exception 'bad score'; end if;

  select * into old_row from public.scores where id = p_id;
  if not found then
    insert into public.scores (id, name, station, score)
    values (p_id, left(coalesce(p_name, ''), 32), p_station, least(p_score, 2000000));
  else
    allowed := old_row.score + greatest(200000, old_row.score / 2)
               * greatest(1, ceil(extract(epoch from (now() - old_row.updated_at)) / 60))::bigint;
    update public.scores
       set name = left(coalesce(p_name, ''), 32),
           station = p_station,
           score = greatest(old_row.score, least(p_score, allowed)),
           updated_at = now()
     where id = p_id;
  end if;
end;
$$;

revoke all on function public.submit_score(text, text, text, bigint) from public;
grant execute on function public.submit_score(text, text, text, bigint) to anon, authenticated;


-- Недельные сезоны и события аналитики (добавление к существующей схеме).
create table if not exists public.weekly_scores (
  id text not null,
  week_start date not null default date_trunc('week', now())::date,
  name text not null default '',
  station text not null,
  score bigint not null default 0 check (score >= 0),
  updated_at timestamptz not null default now(),
  primary key (id, week_start)
);
create index if not exists weekly_scores_rank_idx on public.weekly_scores (week_start, score desc);
alter table public.weekly_scores enable row level security;
drop policy if exists "weekly scores read" on public.weekly_scores;
create policy "weekly scores read" on public.weekly_scores for select using (true);
revoke insert, update, delete on public.weekly_scores from anon, authenticated;
grant select on public.weekly_scores to anon, authenticated;
create or replace function public.submit_weekly_score(p_id text, p_name text, p_station text, p_score bigint)
returns void language plpgsql security definer set search_path=public as $$
declare w date := date_trunc('week', now())::date;
begin
  if p_id is null or char_length(p_id)<3 or char_length(p_id)>64 then raise exception 'bad id'; end if;
  if p_station is null or p_station !~ '^[A-Za-zА-Яа-яЁё0-9 .«»"-]{2,20}$' then raise exception 'bad station'; end if;
  if p_score is null or p_score<0 then raise exception 'bad score'; end if;
  insert into public.weekly_scores(id,week_start,name,station,score) values(p_id,w,left(coalesce(p_name,''),32),p_station,least(p_score,2000000))
  on conflict(id,week_start) do update set name=excluded.name, station=excluded.station, score=greatest(weekly_scores.score,least(excluded.score,weekly_scores.score+greatest(200000,weekly_scores.score/2))), updated_at=now();
end; $$;
revoke all on function public.submit_weekly_score(text,text,text,bigint) from public;
grant execute on function public.submit_weekly_score(text,text,text,bigint) to anon, authenticated;

create table if not exists public.game_events (
  id bigint generated always as identity primary key,
  event_name text not null check (char_length(event_name)<=64),
  player_id text,
  session_id text,
  properties jsonb not null default '{}'::jsonb check (octet_length(properties::text) <= 2000),
  created_at timestamptz not null default now()
);
create index if not exists game_events_created_idx on public.game_events(created_at desc);
create index if not exists game_events_name_idx on public.game_events(event_name,created_at desc);
alter table public.game_events enable row level security;
revoke all on public.game_events from anon, authenticated;
grant insert on public.game_events to anon, authenticated;
drop policy if exists "game events insert" on public.game_events;
create policy "game events insert" on public.game_events for insert to anon, authenticated with check (true);
grant usage, select on sequence public.game_events_id_seq to anon, authenticated;
