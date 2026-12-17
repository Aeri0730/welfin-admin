import { useProducts } from '@/api/queries';
import { DropdownField } from '@/components/Field';
import { manufacturerNames } from './manufacturer';

/** 제조사 입력: 이미 등록된 제조사에서 고르거나, 없으면 메뉴 아래에서 직접 적는다. 빈 글자 = 없음 */
export function ManufacturerField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const products = useProducts();
  const options = [
    { value: '', label: '제조사 없음' },
    ...manufacturerNames(products.data ?? []).map((name) => ({ value: name, label: name })),
  ];
  return (
    <DropdownField
      label="제조사 (선택)"
      value={value}
      options={options}
      onChange={onChange}
      custom={{ title: '목록에 없으면 직접 입력', placeholder: '예: OO전자', maxLength: 40 }}
    />
  );
}
