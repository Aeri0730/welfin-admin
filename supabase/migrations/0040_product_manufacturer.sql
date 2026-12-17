-- =====================================================================
-- 0040: 제품 제조사 (기준 정보에서 입력, 재고 현황에서 걸러 보기)
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요.
-- =====================================================================

alter table public.products
  add column if not exists manufacturer text;

comment on column public.products.manufacturer is '제조사';

notify pgrst, 'reload schema';
