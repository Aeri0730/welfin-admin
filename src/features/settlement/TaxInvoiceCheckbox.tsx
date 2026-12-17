import type { ReactNode } from 'react';
import { usePatchSettlement } from '@/api/queries';
import type { Settlement } from '@/api/types';
import { useToast } from '@/components/Toast';
import * as s from './TaxInvoiceCheckbox.css';

interface TaxInvoiceCheckboxProps {
  item: Settlement;
  /** 체크박스 옆에 보일 글자 */
  children?: ReactNode;
}

/** 세금계산서 발행 여부. 누르면 바로 저장한다 (행 클릭으로 열리는 수정 창은 띄우지 않음) */
export function TaxInvoiceCheckbox({ item, children }: TaxInvoiceCheckboxProps) {
  const toast = useToast();
  const save = usePatchSettlement();
  // 저장하는 동안에는 방금 누른 값을 보여준다
  const checked = save.isPending ? (save.variables.taxInvoiced ?? item.taxInvoiced) : item.taxInvoiced;

  const handleChange = (taxInvoiced: boolean) =>
    save.mutate({ id: item.id, taxInvoiced }, { onError: (error) => toast(error.message) });

  return (
    <label className={s.label} onClick={(e) => e.stopPropagation()}>
      <input
        type="checkbox"
        className={s.checkbox}
        checked={checked}
        disabled={save.isPending}
        onChange={(e) => handleChange(e.target.checked)}
        aria-label={`${item.seller} ${item.productText} 세금계산서 발행 여부`}
      />
      {children}
    </label>
  );
}
