-- =====================================================================
-- 0030: 입출고 기록의 유형·창고·제품·거래처까지 수정 + 여러 건 한꺼번에 삭제
-- SQL Editor 에서 통째로 실행하세요. (0029 다음에 실행, 여러 번 실행해도 괜찮아요)
--
-- - 본인이 등록한 기록, 또는 관리자만 고칠 수 있다 (0017 의 lock_own_movement 사용)
-- - 입고 ↔ 출고 ↔ 이동 사이로 유형을 바꿀 수 있다 (한 줄씩). 조정 기록은 유형을 못 바꾼다
-- - 유형에 맞게 창고·매입처·판매처를 정리한다
--     입고: 도착 창고 + 매입처
--     출고: 출발 창고 (+ 판매처 선택)
--     이동: 출발 창고 + 도착 창고 (서로 달라야 함)
-- - 이동 묶음에 붙은 쿠팡 입고 상세(transfer_details)는 건드리지 않는다
-- =====================================================================

create or replace function public.edit_movement(
  p_id                 bigint,
  p_type               public.movement_type,
  p_moved_on           date,
  p_product_id         bigint,
  p_quantity           int,
  p_from_warehouse_id  bigint,
  p_to_warehouse_id    bigint,
  p_partner_id         bigint,
  p_sales_channel_id   bigint,
  p_memo               text,
  p_scheduled_at       timestamptz default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v         public.stock_movements := public.lock_own_movement(p_id);
  v_pending boolean := v.scheduled_at is not null and v.scheduled_at > now();
  v_type    public.movement_type := coalesce(p_type, v.type);
  v_from    bigint;
  v_to      bigint;
  v_partner bigint;
  v_channel bigint;
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception '수량은 1개 이상이어야 해요' using errcode = 'P0001';
  end if;

  if v.type = 'adjust' and v_type <> 'adjust' or v.type <> 'adjust' and v_type = 'adjust' then
    raise exception '조정 기록은 유형을 바꿀 수 없어요' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception '등록되지 않은 제품이에요' using errcode = 'P0001';
  end if;

  case v_type
    when 'inbound' then
      v_to := p_to_warehouse_id;
      v_partner := p_partner_id;
      if v_to is null then raise exception '도착 창고를 골라주세요' using errcode = 'P0001'; end if;
      if v_partner is null then raise exception '매입처를 골라주세요' using errcode = 'P0001'; end if;
    when 'outbound' then
      v_from := p_from_warehouse_id;
      v_channel := p_sales_channel_id;
      if v_from is null then raise exception '출발 창고를 골라주세요' using errcode = 'P0001'; end if;
    when 'transfer' then
      v_from := p_from_warehouse_id;
      v_to := p_to_warehouse_id;
      if v_from is null or v_to is null then
        raise exception '출발 창고와 도착 창고를 골라주세요' using errcode = 'P0001';
      end if;
      if v_from = v_to then
        raise exception '출발 창고와 도착 창고가 같아요' using errcode = 'P0001';
      end if;
    else
      -- 조정: 창고·방향은 그대로
      v_from := v.from_warehouse_id;
      v_to := v.to_warehouse_id;
  end case;

  update public.stock_movements
  set type              = v_type,
      product_id        = p_product_id,
      quantity          = p_quantity,
      from_warehouse_id = v_from,
      to_warehouse_id   = v_to,
      partner_id        = v_partner,
      sales_channel_id  = v_channel,
      memo              = nullif(trim(p_memo), ''),
      scheduled_at      = case when v_pending and p_scheduled_at is not null then p_scheduled_at else scheduled_at end,
      moved_on          = case
                            when v_pending and p_scheduled_at is not null then (p_scheduled_at at time zone 'Asia/Seoul')::date
                            else coalesce(p_moved_on, moved_on)
                          end,
      updated_at        = now(),
      updated_by        = auth.uid()
  where id = p_id;
end;
$$;

-- 여러 건 삭제: 하나라도 권한이 없으면 아무것도 지우지 않는다
create or replace function public.delete_movements(p_ids bigint[])
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    bigint;
  v_count int;
begin
  foreach v_id in array coalesce(p_ids, '{}') loop
    perform public.lock_own_movement(v_id);
  end loop;
  delete from public.stock_movements where id = any (p_ids);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.edit_movement(bigint, public.movement_type, date, bigint, int, bigint, bigint, bigint, bigint, text, timestamptz) from public, anon;
grant execute on function public.edit_movement(bigint, public.movement_type, date, bigint, int, bigint, bigint, bigint, bigint, text, timestamptz) to authenticated;
revoke all on function public.delete_movements(bigint[]) from public, anon;
grant execute on function public.delete_movements(bigint[]) to authenticated;

notify pgrst, 'reload schema';
