import type { Product } from '@/api/types';
import { SelectField } from '@/components/Field';
import { ALL_PARTNERS, NO_PARTNER, partnerNamesOf } from './productPartner';

interface PartnerFilterProps {
  products: Product[];
  value: string;
  onChange: (value: string) => void;
}

/** 매입처별로 보기 */
export function PartnerFilter({ products, value, onChange }: PartnerFilterProps) {
  const names = partnerNamesOf(products);
  // 고른 매입처의 이름이 바뀌어 목록에서 사라져도 지금 걸린 조건은 그대로 보이게
  const isGone = value !== ALL_PARTNERS && value !== NO_PARTNER && !names.includes(value);

  return (
    <SelectField label="매입처" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value={ALL_PARTNERS}>전체 매입처</option>
      {(isGone ? [value, ...names] : names).map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
      <option value={NO_PARTNER}>매입처 없음</option>
    </SelectField>
  );
}
