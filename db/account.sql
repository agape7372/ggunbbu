-- 건뿌 계정 저장(src/platform/account.ts · src/meta/cloud.ts). 건뿌만 쓰는 Supabase 프로젝트에 관리자로 한 번 돌린다(여러 번 돌려도 같다).
-- 계정 삭제가 auth.users 줄을 지우니 다른 앱과 같은 프로젝트에 두지 않는다. 바탕 = 냥수제비 db/account.sql(2026-12-10 판, 운영에서 돌고 있다).
--
-- 계정마다 저장 한 덩이와 서버가 매기는 번호(rev). 쓰기는 save_put 하나 — 앱이 마지막으로 본 번호와 같을 때만 바꾸고,
-- 다르면 안 바꾼다(앱이 다시 받아 합친다). 바로 앞 판은 prev에 남는다. 표에 직접 쓰는 길은 없다.

create table if not exists public.cloud_save (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  rev        bigint not null,
  v          int not null,
  data       jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 262144),
  hash       text not null check (length(hash) <= 64),
  prev       jsonb,
  updated_at timestamptz not null default now()
);

alter table public.cloud_save enable row level security;
revoke all on public.cloud_save from anon, authenticated;
grant select on public.cloud_save to authenticated;
drop policy if exists cloud_save_own on public.cloud_save;
create policy cloud_save_own on public.cloud_save for select to authenticated using (user_id = (select auth.uid()));

-- 내 저장 {rev, v, data} 또는 null
create or replace function public.save_get() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('rev', c.rev, 'v', c.v, 'data', c.data)
  from public.cloud_save c where c.user_id = (select auth.uid());
$$;

-- {ok, rev} 또는 {conflict, rev}. 2초 안에 또 쓰면 429
create or replace function public.save_put(base_rev bigint, v int, data jsonb, hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  cur public.cloud_save%rowtype;
  n int;
begin
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'account required' using errcode = '42501';
  end if;
  if save_put.base_rev is null or save_put.v is null or save_put.data is null or save_put.hash is null then
    raise exception 'missing field' using errcode = '22004';
  end if;

  select * into cur from public.cloud_save c where c.user_id = uid for update;
  if not found then
    if save_put.base_rev <> 0 then return jsonb_build_object('conflict', true, 'rev', 0); end if;
    insert into public.cloud_save (user_id, rev, v, data, hash)
    values (uid, 1, save_put.v, save_put.data, save_put.hash) on conflict (user_id) do nothing;
    get diagnostics n = row_count;
    return case when n = 1 then jsonb_build_object('ok', true, 'rev', 1) else jsonb_build_object('conflict', true, 'rev', 1) end;
  end if;
  if cur.rev <> save_put.base_rev then return jsonb_build_object('conflict', true, 'rev', cur.rev); end if;
  if cur.updated_at > now() - interval '2 seconds' then raise sqlstate 'PT429' using message = 'save_put too fast'; end if;

  update public.cloud_save c
  set rev = cur.rev + 1, v = save_put.v, data = save_put.data, hash = save_put.hash, prev = cur.data, updated_at = now()
  where c.user_id = uid;
  return jsonb_build_object('ok', true, 'rev', cur.rev + 1);
end;
$$;

-- 계정 삭제(Play 정책: 앱 안에 지우는 길이 있어야 한다). 저장은 같이 지워진다
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'account required' using errcode = '42501'; end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.save_get(), public.save_put(bigint, int, jsonb, text), public.delete_account() from public, anon;
grant execute on function public.save_get(), public.save_put(bigint, int, jsonb, text), public.delete_account() to authenticated;
