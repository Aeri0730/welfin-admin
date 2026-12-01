-- =====================================================================
-- 0031: 정산 3개 탭(판매처 대금 수령 · 거래처 입금 일정 · 배차비) 관련 파일 첨부
-- SQL Editor 에서 통째로 실행하세요. (0030 다음에 실행, 여러 번 실행해도 괜찮아요)
--
-- - 파일은 Storage 의 비공개 버킷 'settlement-files' 에 올린다
-- - 어떤 건에 붙은 파일인지는 settlement_files 표에 남긴다
--     target = 'settlement' (settlements.id) / 'dispatch' (dispatches.id)
-- - 로그인한 사람은 모두 올리고 내려받고 지울 수 있다 (정산 표와 같은 권한)
-- =====================================================================

insert into storage.buckets (id, name, public)
values ('settlement-files', 'settlement-files', false)
on conflict (id) do nothing;

create table if not exists public.settlement_files (
  id          bigint generated always as identity primary key,
  target      text not null check (target in ('settlement', 'dispatch')),
  record_id   bigint not null,
  name        text not null,              -- 올린 원래 파일 이름
  path        text not null unique,       -- 버킷 안 경로
  size        bigint,
  created_by  uuid default auth.uid() references public.profiles (id),
  created_at  timestamptz not null default now()
);

create index if not exists settlement_files_record_idx on public.settlement_files (target, record_id);

alter table public.settlement_files enable row level security;

drop policy if exists "settlement_files: 조회" on public.settlement_files;
drop policy if exists "settlement_files: 입력" on public.settlement_files;
drop policy if exists "settlement_files: 삭제" on public.settlement_files;
create policy "settlement_files: 조회" on public.settlement_files for select to authenticated using (true);
create policy "settlement_files: 입력" on public.settlement_files for insert to authenticated with check (true);
create policy "settlement_files: 삭제" on public.settlement_files for delete to authenticated using (true);

drop policy if exists "settlement-files: 조회" on storage.objects;
drop policy if exists "settlement-files: 올리기" on storage.objects;
drop policy if exists "settlement-files: 삭제" on storage.objects;
create policy "settlement-files: 조회" on storage.objects
  for select to authenticated using (bucket_id = 'settlement-files');
create policy "settlement-files: 올리기" on storage.objects
  for insert to authenticated with check (bucket_id = 'settlement-files');
create policy "settlement-files: 삭제" on storage.objects
  for delete to authenticated using (bucket_id = 'settlement-files');

notify pgrst, 'reload schema';
