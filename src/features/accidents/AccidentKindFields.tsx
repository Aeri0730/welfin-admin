import { DropdownField, TextField } from '@/components/Field';
import { formatNumber } from '@/lib/format';
import { FARE_ISSUES } from './kinds';
import { formFareDiff, money, onlyDigits, type AccidentForm, type SetAccidentForm } from './form';
import * as s from './accidents.css';

interface FieldsProps {
  f: AccidentForm;
  set: SetAccidentForm;
}

/** 분실: 마지막 배송 이력 */
export function LossFields({ f, set }: FieldsProps) {
  return (
    <>
      <p className={s.groupTitle}>배송 이력</p>
      <TextField
        label="마지막 배송 위치 · 상태"
        containerClassName={s.full}
        placeholder="예: 11/20 옥천HUB 간선하차 이후 조회 없음"
        value={f.lastTracking}
        onChange={(e) => set({ lastTracking: e.target.value })}
      />
    </>
  );
}

/** 파손·일부 분실: 보상받을 계좌 */
export function DamageFields({ f, set }: FieldsProps) {
  return (
    <>
      <p className={s.groupTitle}>보상 계좌</p>
      <TextField
        label="보상받을 계좌"
        containerClassName={s.full}
        placeholder="은행 · 계좌번호 · 예금주"
        value={f.refundAccount}
        onChange={(e) => set({ refundAccount: e.target.value })}
        hint="통장 사본은 아래 증빙 파일에 올려주세요"
      />
    </>
  );
}

/** 운임: 청구 운임 · 정상 운임 · 차액 · 사고 유형 */
export function FareFields({ f, set }: FieldsProps) {
  const diff = formFareDiff(f);
  return (
    <>
      <p className={s.groupTitle}>운임</p>
      <TextField
        label="청구 운임 (원)"
        inputMode="numeric"
        value={money(f.billedFare)}
        onChange={(e) => set({ billedFare: onlyDigits(e.target.value, 12) })}
      />
      <TextField
        label="정상 운임 (원)"
        inputMode="numeric"
        placeholder="계약된 택배비"
        value={money(f.normalFare)}
        onChange={(e) => set({ normalFare: onlyDigits(e.target.value, 12) })}
      />
      <DropdownField
        label="운임 사고 유형"
        value={f.fareIssue}
        options={FARE_ISSUES.map((issue) => ({ value: issue, label: issue }))}
        onChange={(value) => set({ fareIssue: value })}
        renderValue={(label) => label || '골라주세요'}
        custom={{ title: '보기에 없으면 직접 입력', placeholder: '예: 반품 운임 이중 청구', maxLength: 30 }}
      />
      {diff !== null && (
        <p className={s.diffNote}>
          차액 <span className={diff > 0 ? s.diffPlus : undefined}>{formatNumber(diff)}원</span>
          {diff > 0 && ' · 보상 요청 금액을 비워두면 이 금액으로 저장돼요'}
        </p>
      )}
    </>
  );
}
