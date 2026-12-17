-- =====================================================================
-- 0041: 회수 구분에 협찬 추가 (반품 · 교환 · 협찬)
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요. (0003 다음에)
-- =====================================================================

alter table public.returns drop constraint if exists returns_kind_check;
alter table public.returns
  add constraint returns_kind_check check (kind in ('return', 'exchange', 'sponsored'));

notify pgrst, 'reload schema';
