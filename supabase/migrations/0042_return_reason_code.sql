-- =====================================================================
-- 0042: 회수 사유 코드 (A1 작동불량, A2 단순변심 …)
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요.
--   - 코드표는 화면 쪽 src/features/returns/reasons.ts 에 있다. 사유를 추가해도 SQL 은 필요 없다.
--   - 예전에 글로 적은 사유(reason)는 그대로 둔다. 코드가 비어 있으면 화면에서 글을 보고 분류한다.
-- =====================================================================

alter table public.returns
  add column if not exists reason_code text;

comment on column public.returns.reason_code is '회수 사유 코드 (A1 작동불량, A2 단순변심 …)';

notify pgrst, 'reload schema';
