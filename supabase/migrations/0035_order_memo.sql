-- =====================================================================
-- 0035: 발주 신청 메모
-- SQL Editor 에서 통째로 실행하세요. 여러 번 실행해도 괜찮아요. (0026 다음에)
--   - 기존 '상세요구사항'(request_note)은 화면에서 '배송메시지'로 부른다. 저장된 내용은 그대로.
--   - memo 는 그 외 내부 메모 (발주처에 보내는 엑셀에는 넣지 않는다).
-- =====================================================================

alter table public.order_requests
  add column if not exists memo text;

comment on column public.order_requests.request_note is '배송메시지 (예전 이름: 상세요구사항)';
comment on column public.order_requests.memo is '그 외 메모 (내부용)';

notify pgrst, 'reload schema';
