import type { Accident, AccidentInput, AccidentKind, AccidentStatus } from '@/api/accidents';
import { formatPhone } from '@/features/returns/parse';
import { formatNumber, today } from '@/lib/format';
import { DEFAULT_SENDER, EVIDENCE_CHECKLIST } from './kinds';

export const onlyDigits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);
/** 입력칸에 보이는 금액 (1,000 단위 쉼표) */
export const money = (value: string) => (value ? formatNumber(Number(value)) : '');

const str = (v: number | null) => (v === null ? '' : String(v));
const numOrNull = (v: string) => (v ? Number(v) : null);

/** 모달 입력값 (숫자도 입력 중에는 문자열) */
export function initialForm(item: Accident | null) {
  return {
    kind: item?.kind ?? ('loss' as AccidentKind),
    status: item?.status ?? ('received' as AccidentStatus),
    reportedOn: item?.reportedOn ?? today(),
    carrier: item?.carrier ?? 'CJ대한통운',
    invoiceNo: item?.invoiceNo ?? '',
    orderNo: item?.orderNo ?? '',
    shippedOn: item?.shippedOn ?? '',
    senderName: item ? (item.senderName ?? '') : DEFAULT_SENDER,
    senderPhone: item?.senderPhone ?? '',
    recipient: item?.recipient ?? '',
    recipientPhone: item?.recipientPhone ?? '',
    zipCode: item?.zipCode ?? '',
    address: item?.address ?? '',
    /** 저장할 때 주소 뒤에 붙여서 한 칸(address)으로 보낸다 */
    addressDetail: '',
    productName: item?.productName ?? '',
    quantity: item ? str(item.quantity) : '1',
    itemValue: str(item?.itemValue ?? null),
    lastTracking: item?.lastTracking ?? '',
    refundAccount: item?.refundAccount ?? '',
    billedFare: str(item?.billedFare ?? null),
    normalFare: str(item?.normalFare ?? null),
    fareIssue: item?.fareIssue ?? '',
    description: item?.description ?? '',
    claimAmount: str(item?.claimAmount ?? null),
    compensationAmount: str(item?.compensationAmount ?? null),
    compensatedOn: item?.compensatedOn ?? '',
    evidence: item?.evidence ?? [],
    memo: item?.memo ?? '',
  };
}

export type AccidentForm = ReturnType<typeof initialForm>;
export type SetAccidentForm = (patch: Partial<AccidentForm>) => void;

/** 입력 중 운임 차액 (청구 - 정상). 둘 중 하나라도 비면 null */
export function formFareDiff(f: AccidentForm): number | null {
  if (!f.billedFare || !f.normalFare) return null;
  return Number(f.billedFare) - Number(f.normalFare);
}

export function problemOf(f: AccidentForm): string | null {
  if (!f.invoiceNo.trim()) return '운송장 번호를 적어주세요';
  if (f.kind !== 'fare' && !f.productName.trim()) return '상품명을 골라주세요';
  if (!f.description.trim()) return '사고 내용을 적어주세요';
  return null;
}

/**
 * 저장할 값으로 바꾼다.
 * 지금 유형에서 쓰지 않는 칸은 비워서 보낸다 (유형을 바꿨을 때 이전 값이 남지 않게).
 */
export function toInput(f: AccidentForm, id: number | undefined): AccidentInput {
  const isFare = f.kind === 'fare';
  const diff = formFareDiff(f);
  // 운임 사고는 보상 요청 금액을 비워두면 차액으로 채운다
  const claimAmount = numOrNull(f.claimAmount) ?? (isFare && diff !== null && diff > 0 ? diff : null);
  const address = [f.address.trim(), f.addressDetail.trim()].filter(Boolean).join(' ');
  const checklist = EVIDENCE_CHECKLIST[f.kind];

  return {
    id,
    kind: f.kind,
    status: f.status,
    reportedOn: f.reportedOn,
    carrier: f.carrier,
    invoiceNo: f.invoiceNo,
    orderNo: f.orderNo,
    shippedOn: f.shippedOn || null,
    senderName: isFare ? null : f.senderName,
    senderPhone: isFare || !f.senderPhone.trim() ? null : formatPhone(f.senderPhone),
    recipient: isFare ? null : f.recipient,
    recipientPhone: isFare || !f.recipientPhone.trim() ? null : formatPhone(f.recipientPhone),
    zipCode: isFare ? null : f.zipCode,
    address: isFare ? null : address,
    productName: isFare ? null : f.productName,
    quantity: isFare ? null : numOrNull(f.quantity),
    itemValue: isFare ? null : numOrNull(f.itemValue),
    lastTracking: f.kind === 'loss' ? f.lastTracking : null,
    refundAccount: f.kind === 'damage' ? f.refundAccount : null,
    billedFare: isFare ? numOrNull(f.billedFare) : null,
    normalFare: isFare ? numOrNull(f.normalFare) : null,
    fareIssue: isFare ? f.fareIssue : null,
    description: f.description,
    claimAmount,
    compensationAmount: numOrNull(f.compensationAmount),
    compensatedOn: f.status === 'compensated' ? f.compensatedOn || today() : null,
    evidence: f.evidence.filter((name) => checklist.includes(name)),
    memo: f.memo,
  };
}
