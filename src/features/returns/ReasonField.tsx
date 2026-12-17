import type { ReturnKind } from '@/api/types';
import { SelectField } from '@/components/Field';
import { REASONS_BY_KIND, RETURN_REASON_LABEL, type ReturnReasonCode } from './reasons';

interface ReasonFieldProps {
  kind: ReturnKind | '';
  value: ReturnReasonCode | '';
  onChange: (code: ReturnReasonCode | '') => void;
  /** 예전에 글로 적어둔 사유 (있으면 아래에 보여준다) */
  writtenReason?: string | null;
}

/** 회수 사유 선택. 반품/교환에 따라 보기가 다르다 */
export function ReasonField({ kind, value, onChange, writtenReason }: ReasonFieldProps) {
  const codes = kind ? REASONS_BY_KIND[kind] : [];
  // 이미 고른 사유가 이 구분의 보기에 없어도 그대로 보이게
  const shownCodes = value && !codes.includes(value) ? [value, ...codes] : codes;
  const hint = writtenReason ? `적어둔 사유: ${writtenReason}` : shownCodes.length === 0 ? '반품이나 교환을 고르면 선택할 수 있어요' : undefined;

  return (
    <SelectField
      label="사유"
      value={value}
      onChange={(e) => onChange(e.target.value as ReturnReasonCode | '')}
      disabled={shownCodes.length === 0}
      hint={hint}
    >
      <option value="">미지정</option>
      {shownCodes.map((code) => (
        <option key={code} value={code}>
          {`${code} ${RETURN_REASON_LABEL[code]}`}
        </option>
      ))}
    </SelectField>
  );
}
