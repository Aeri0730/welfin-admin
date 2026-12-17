import type { Product } from '@/api/types';
import { SelectField } from '@/components/Field';
import { ALL_MANUFACTURERS, NO_MANUFACTURER, manufacturerNames } from './manufacturer';

interface ManufacturerFilterProps {
  products: Product[];
  value: string;
  onChange: (value: string) => void;
}

/** 제조사별로 보기 */
export function ManufacturerFilter({ products, value, onChange }: ManufacturerFilterProps) {
  const names = manufacturerNames(products);
  // 고른 제조사의 이름이 바뀌어 목록에서 사라져도 지금 걸린 조건은 그대로 보이게
  const isGone = value !== ALL_MANUFACTURERS && value !== NO_MANUFACTURER && !names.includes(value);

  return (
    <SelectField label="제조사" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value={ALL_MANUFACTURERS}>전체 제조사</option>
      {(isGone ? [value, ...names] : names).map((name) => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
      <option value={NO_MANUFACTURER}>제조사 없음</option>
    </SelectField>
  );
}
