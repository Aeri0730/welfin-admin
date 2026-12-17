import { usePartners } from '@/api/queries';
import { DropdownField } from '@/components/Field';

/** 제품의 매입처: 기준 정보에 등록된 매입처 중에서 고른다. 빈 글자 = 없음 */
export function ProductPartnerField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const partners = usePartners();
  const names = (partners.data ?? []).filter((partner) => partner.isActive || partner.name === value).map((partner) => partner.name);
  // 이미 저장된 이름이 매입처 목록에 없어도 그대로 보이게
  const isUnregistered = value !== '' && !names.includes(value);
  const options = [
    { value: '', label: '매입처 없음' },
    ...(isUnregistered ? [{ value, label: value, hint: '매입처 목록에 없음' }] : []),
    ...names.map((name) => ({ value: name, label: name })),
  ];
  return (
    <DropdownField
      label="매입처 (선택)"
      hint={partners.data?.length === 0 ? '매입처를 먼저 추가해주세요' : undefined}
      value={value}
      options={options}
      onChange={onChange}
    />
  );
}
