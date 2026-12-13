-- =====================================================================
-- 0037: 택배 사고접수 (분실 · 파손 · 운임)
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요.
--   - 유형(kind)마다 쓰는 칸이 다르다
--       loss   : 상품 가액, 마지막 배송 이력
--       damage : 상품 가액, 보상 계좌
--       fare   : 청구 운임, 정상 운임, 운임 사고 유형
--   - 증빙 사진·영수증 파일은 settlement_files(target = 'accident')에 붙인다
--   - 회수 메뉴 아래 화면이라 스타팩직원(0032 회수 전용 계정)도 보고 고칠 수 있다 (can_use_returns)
--     스타팩직원은 첨부파일도 사고접수 것만 열 수 있다 (정산·배차비 파일은 회사 직원만)
-- =====================================================================

create table if not exists public.accidents (
  id                  bigint generated always as identity primary key,
  kind                text not null check (kind in ('loss', 'damage', 'fare')),
  status              text not null default 'received' check (status in ('received', 'reviewing', 'compensated')),
  reported_on         date not null default (now() at time zone 'Asia/Seoul')::date,  -- 접수일
  carrier             text not null default 'CJ대한통운',
  invoice_no          text,              -- 운송장 번호
  order_no            text,              -- 자사 주문번호
  shipped_on          date,              -- 발송일
  sender_name         text,              -- 발송인 (회사명)
  sender_phone        text,              -- 발송 담당자 연락처
  recipient           text,              -- 수령인
  recipient_phone     text,
  zip_code            text,
  address             text,
  product_name        text,
  quantity            int check (quantity is null or quantity > 0),
  item_value          bigint check (item_value is null or item_value >= 0),     -- 상품 가액
  last_tracking       text,              -- 마지막 배송 위치 및 상태 (분실)
  refund_account      text,              -- 보상받을 계좌 (파손)
  billed_fare         bigint check (billed_fare is null or billed_fare >= 0),   -- 청구 운임
  normal_fare         bigint check (normal_fare is null or normal_fare >= 0),   -- 정상(계약) 운임
  fare_issue          text,              -- 중복 청구 / 오청구 / 미집하 …
  description         text,              -- 사고 내용 · 경위
  claim_amount        bigint check (claim_amount is null or claim_amount >= 0),        -- 보상 요청 금액
  compensation_amount bigint check (compensation_amount is null or compensation_amount >= 0), -- 최종 보상 금액
  compensated_on      date,
  evidence            text[] not null default '{}',   -- 준비한 증빙 (체크리스트)
  memo                text,
  created_by          uuid default auth.uid() references public.profiles (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists accidents_reported_on_idx on public.accidents (reported_on);

alter table public.accidents enable row level security;

drop policy if exists "accidents: 조회" on public.accidents;
drop policy if exists "accidents: 입력" on public.accidents;
drop policy if exists "accidents: 수정" on public.accidents;
drop policy if exists "accidents: 삭제" on public.accidents;
create policy "accidents: 조회" on public.accidents for select to authenticated using (public.can_use_returns());
create policy "accidents: 입력" on public.accidents for insert to authenticated with check (public.can_use_returns());
create policy "accidents: 수정" on public.accidents for update to authenticated using (public.can_use_returns()) with check (public.can_use_returns());
create policy "accidents: 삭제" on public.accidents for delete to authenticated using (public.can_use_returns());

-- 사고접수에도 파일을 붙일 수 있게
alter table public.settlement_files drop constraint if exists settlement_files_target_check;
alter table public.settlement_files
  add constraint settlement_files_target_check check (target in ('settlement', 'dispatch', 'accident'));

-- 첨부파일 기록: 회사 직원은 전부, 스타팩직원은 사고접수 것만
drop policy if exists "settlement_files: 조회" on public.settlement_files;
drop policy if exists "settlement_files: 입력" on public.settlement_files;
drop policy if exists "settlement_files: 삭제" on public.settlement_files;
create policy "settlement_files: 조회" on public.settlement_files for select to authenticated
  using (public.is_member() or (target = 'accident' and public.can_use_returns()));
create policy "settlement_files: 입력" on public.settlement_files for insert to authenticated
  with check (public.is_member() or (target = 'accident' and public.can_use_returns()));
create policy "settlement_files: 삭제" on public.settlement_files for delete to authenticated
  using (public.is_member() or (target = 'accident' and public.can_use_returns()));

-- 버킷 파일: 경로가 accident/... 인 것만 스타팩직원도
drop policy if exists "settlement-files: 조회" on storage.objects;
drop policy if exists "settlement-files: 올리기" on storage.objects;
drop policy if exists "settlement-files: 삭제" on storage.objects;
create policy "settlement-files: 조회" on storage.objects for select to authenticated
  using (bucket_id = 'settlement-files' and (public.is_member() or ((storage.foldername(name))[1] = 'accident' and public.can_use_returns())));
create policy "settlement-files: 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'settlement-files' and (public.is_member() or ((storage.foldername(name))[1] = 'accident' and public.can_use_returns())));
create policy "settlement-files: 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'settlement-files' and (public.is_member() or ((storage.foldername(name))[1] = 'accident' and public.can_use_returns())));

notify pgrst, 'reload schema';
