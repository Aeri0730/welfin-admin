import { useMemo, useState } from 'react';
import { useProducts } from '@/api/queries';
import type { Product } from '@/api/types';
import { Button } from '@/components/Button';
import { SearchSelectField, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import * as s from './ProductNameField.css';

/** 사용 중인 제품 이름들. 이미 적혀 있는 이름이 목록에 없으면 맨 위에 넣어 그대로 보이게 한다 */
function nameOptions(products: Product[], current: string) {
  const options = products.filter((p) => p.isActive).map((p) => ({ value: p.name, label: p.name, hint: p.sku }));
  if (!current || options.some((o) => o.value === current)) return options;
  return [{ value: current, label: current, hint: '직접 입력' }, ...options];
}

/** 제품명: 등록된 제품에서 고르거나 '직접 입력'으로 적는다 (이름만 저장) */
export function ProductNameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const products = useProducts();
  const [manual, setManual] = useState(false);
  const options = useMemo(() => nameOptions(products.data ?? [], value), [products.data, value]);

  return (
    <div className={s.row}>
      {manual ? (
        <TextField
          label="제품명"
          containerClassName={s.grow}
          placeholder="제품명을 직접 적어주세요"
          value={value}
          autoFocus
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <SearchSelectField
          label="제품명"
          ariaLabel="제품명"
          containerClassName={s.grow}
          placeholder="제품 이름이나 품번으로 검색"
          value={value}
          options={options}
          onChange={onChange}
        />
      )}
      <Button variant="weak" className={s.toggle} onClick={() => setManual((prev) => !prev)}>
        {manual ? (
          '목록에서 고르기'
        ) : (
          <>
            <Icon name="plus" size={14} />
            직접 입력
          </>
        )}
      </Button>
    </div>
  );
}
