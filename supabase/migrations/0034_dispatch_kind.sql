-- =====================================================================
-- 0034: 배차 종류 (불량 제품 반품 · 매입 제품 입고 등)
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요.
--   - 보기에 없는 종류는 화면에서 직접 입력해 추가한다 (따로 목록 테이블 없이 쓰인 값을 모아 보기로 보여준다).
-- =====================================================================

alter table public.dispatches
  add column if not exists kind text;

comment on column public.dispatches.kind is '배차 종류 (불량 제품 반품, 매입 제품 입고 등)';

notify pgrst, 'reload schema';
