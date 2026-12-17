-- =====================================================================
-- 0039: 정산(판매처 대금 수령 · 거래처 입금 일정) 세금계산서 발행 여부 · 입금 완료일
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요. (0011 다음에)
-- =====================================================================

alter table public.settlements
  add column if not exists tax_invoiced boolean not null default false,
  add column if not exists paid_on date;

comment on column public.settlements.tax_invoiced is '세금계산서 발행 여부';
comment on column public.settlements.paid_on is '입금 완료일 (null = 완료 전)';

notify pgrst, 'reload schema';
