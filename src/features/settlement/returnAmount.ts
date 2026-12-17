/** 수정 창에서 입력 중인 값 (숫자만 든 글자, 비었으면 '') */
interface ReturnAmountFields {
  returnQty: string;
  unitPrice: string;
  returnAmount: string;
}

/** 반품비 · 반품금액 = 반품수량 × 단가 */
export const autoReturnAmount = ({ returnQty, unitPrice }: Pick<ReturnAmountFields, 'returnQty' | 'unitPrice'>) =>
  Number(returnQty || 0) * Number(unitPrice || 0);

/**
 * 반품수량이나 단가가 바뀌었으면 반품비를 다시 계산해 채운다.
 * 직접 다르게 적어둔 반품비는 건드리지 않는다.
 */
export function withAutoReturnAmount<T extends ReturnAmountFields>(prev: T, next: T): T {
  if (prev.returnQty === next.returnQty && prev.unitPrice === next.unitPrice) return next;
  const isManual = prev.returnAmount !== '' && Number(prev.returnAmount) !== autoReturnAmount(prev);
  if (isManual) return next;
  const amount = autoReturnAmount(next);
  return { ...next, returnAmount: amount > 0 ? String(amount) : '' };
}
