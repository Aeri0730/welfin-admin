-- =====================================================================
-- 0032: 회수 전용 계정 (외부 직원)
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요.
--
-- role = 'returns' 인 사람은 회수 화면에 필요한 것만 볼 수 있다.
--   - returns: 조회·등록·수정·삭제
--   - products: 조회만 (회수 건의 제품 고르기)
--   - profiles: 본인 것만 조회
-- 그 밖의 표(재고·매출·정산 등)는 막는다.
-- =====================================================================

-- 1. 권한 종류에 'returns' 추가
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('admin', 'staff', 'returns'));

-- 2. '등록된 직원' 은 회사 직원(admin, staff)만. 0027 에서 모든 정책에 붙어 있어서
--    이것만 바꾸면 회수 전용 계정은 나머지 표를 전부 못 본다.
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'staff')
  );
$$;

-- 3. 회수 화면을 쓸 수 있는 사람 (회사 직원 + 회수 전용)
create or replace function public.can_use_returns()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('admin', 'staff', 'returns')
  );
$$;

revoke all on function public.can_use_returns() from public, anon;
grant execute on function public.can_use_returns() to authenticated;

-- 4. returns 정책: is_member() 대신 can_use_returns()
drop policy if exists "returns: 조회" on public.returns;
drop policy if exists "returns: 등록" on public.returns;
drop policy if exists "returns: 수정" on public.returns;
drop policy if exists "returns: 삭제" on public.returns;
create policy "returns: 조회" on public.returns
  for select to authenticated using (public.can_use_returns());
create policy "returns: 등록" on public.returns
  for insert to authenticated with check (public.can_use_returns() and created_by = auth.uid());
create policy "returns: 수정" on public.returns
  for update to authenticated using (public.can_use_returns()) with check (public.can_use_returns());
create policy "returns: 삭제" on public.returns
  for delete to authenticated using (public.can_use_returns());

-- 5. 제품은 조회만 추가로 열어준다 (수정 정책은 그대로 관리자만)
drop policy if exists "products: 회수 전용 조회" on public.products;
create policy "products: 회수 전용 조회" on public.products
  for select to authenticated using (public.can_use_returns());

-- 6. 본인 프로필은 누구나 조회 (로그인 후 이름·권한 표시)
drop policy if exists "profiles: 본인 조회" on public.profiles;
create policy "profiles: 본인 조회" on public.profiles
  for select to authenticated using (id = auth.uid());

-- 7. RLS 를 우회하는 함수 중 직원 확인이 없던 것에 추가
create or replace function public.cancel_scheduled_movements(p_batch_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.is_member() then
    raise exception '권한이 없어요';
  end if;

  if exists (
    select 1 from public.stock_movements
    where batch_id = p_batch_id
      and (scheduled_at is null or scheduled_at <= now())
  ) then
    raise exception '이미 반영된 기록은 예정 취소할 수 없어요'
      using errcode = 'P0001';
  end if;

  delete from public.stock_movements where batch_id = p_batch_id;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 8. 정산 첨부파일(storage)도 회사 직원만
drop policy if exists "settlement-files: 조회" on storage.objects;
drop policy if exists "settlement-files: 올리기" on storage.objects;
drop policy if exists "settlement-files: 삭제" on storage.objects;
create policy "settlement-files: 조회" on storage.objects
  for select to authenticated using (bucket_id = 'settlement-files' and public.is_member());
create policy "settlement-files: 올리기" on storage.objects
  for insert to authenticated with check (bucket_id = 'settlement-files' and public.is_member());
create policy "settlement-files: 삭제" on storage.objects
  for delete to authenticated using (bucket_id = 'settlement-files' and public.is_member());

notify pgrst, 'reload schema';
