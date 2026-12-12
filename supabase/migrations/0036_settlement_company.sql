-- =====================================================================
-- 0036: 거래처 입금 일정의 회사명 (웰핀홀딩스 · 스카이로켓)
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요. (0011 다음에)
-- =====================================================================

alter table public.settlements
  add column if not exists company text;

comment on column public.settlements.company is '회사명 (웰핀홀딩스, 스카이로켓)';

notify pgrst, 'reload schema';
