import { supabase } from '@/lib/supabase';
import { deleteAttachmentsOf } from './attachments';
import { readAllPages } from './paging';

/** 사고 유형: 분실 / 파손·일부 분실 / 운임(택배비) */
export type AccidentKind = 'loss' | 'damage' | 'fare';
/** 처리 상태: 접수 → 심사 → 보상 완료 */
export type AccidentStatus = 'received' | 'reviewing' | 'compensated';

/** 택배 사고접수 1건 */
export interface Accident {
  id: number;
  kind: AccidentKind;
  status: AccidentStatus;
  reportedOn: string;
  carrier: string;
  invoiceNo: string | null;
  orderNo: string | null;
  shippedOn: string | null;
  senderName: string | null;
  senderPhone: string | null;
  recipient: string | null;
  recipientPhone: string | null;
  zipCode: string | null;
  address: string | null;
  productName: string | null;
  quantity: number | null;
  /** 상품 가액 (분실·파손) */
  itemValue: number | null;
  /** 마지막 배송 위치 및 상태 (분실) */
  lastTracking: string | null;
  /** 보상받을 계좌 (파손) */
  refundAccount: string | null;
  /** 청구 운임 (운임) */
  billedFare: number | null;
  /** 계약된 정상 운임 (운임) */
  normalFare: number | null;
  /** 중복 청구 · 오청구 · 미집하 … (운임) */
  fareIssue: string | null;
  description: string | null;
  /** 보상 요청 금액 */
  claimAmount: number | null;
  /** 최종 보상 금액 */
  compensationAmount: number | null;
  compensatedOn: string | null;
  /** 준비한 증빙 (체크리스트 항목 이름) */
  evidence: string[];
  memo: string | null;
  createdAt: string;
}

/** 저장할 때 보내는 값 (id 가 있으면 수정) */
export type AccidentInput = Omit<Accident, 'id' | 'createdAt'> & { id?: number };

interface Row {
  id: number;
  kind: AccidentKind;
  status: AccidentStatus;
  reported_on: string;
  carrier: string;
  invoice_no: string | null;
  order_no: string | null;
  shipped_on: string | null;
  sender_name: string | null;
  sender_phone: string | null;
  recipient: string | null;
  recipient_phone: string | null;
  zip_code: string | null;
  address: string | null;
  product_name: string | null;
  quantity: number | null;
  item_value: number | string | null;
  last_tracking: string | null;
  refund_account: string | null;
  billed_fare: number | string | null;
  normal_fare: number | string | null;
  fare_issue: string | null;
  description: string | null;
  claim_amount: number | string | null;
  compensation_amount: number | string | null;
  compensated_on: string | null;
  evidence: string[] | null;
  memo: string | null;
  created_at: string;
}

const COLUMNS = `
  id, kind, status, reported_on, carrier, invoice_no, order_no, shipped_on,
  sender_name, sender_phone, recipient, recipient_phone, zip_code, address,
  product_name, quantity, item_value, last_tracking, refund_account,
  billed_fare, normal_fare, fare_issue, description, claim_amount,
  compensation_amount, compensated_on, evidence, memo, created_at
`;

function toError(error: { code?: string; message: string }): Error {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return new Error('사고접수 테이블이 없어요. supabase/migrations/0037_accidents.sql 을 먼저 실행해주세요');
  }
  if (error.code === '42501') return new Error('권한이 없어요. 관리자에게 문의해주세요');
  return new Error(error.message);
}

/** bigint 는 문자열로 올 수 있다 */
const numOrNull = (v: number | string | null) => (v === null ? null : Number(v));

const mapRow = (r: Row): Accident => ({
  id: r.id,
  kind: r.kind,
  status: r.status,
  reportedOn: r.reported_on,
  carrier: r.carrier,
  invoiceNo: r.invoice_no,
  orderNo: r.order_no,
  shippedOn: r.shipped_on,
  senderName: r.sender_name,
  senderPhone: r.sender_phone,
  recipient: r.recipient,
  recipientPhone: r.recipient_phone,
  zipCode: r.zip_code,
  address: r.address,
  productName: r.product_name,
  quantity: r.quantity,
  itemValue: numOrNull(r.item_value),
  lastTracking: r.last_tracking,
  refundAccount: r.refund_account,
  billedFare: numOrNull(r.billed_fare),
  normalFare: numOrNull(r.normal_fare),
  fareIssue: r.fare_issue,
  description: r.description,
  claimAmount: numOrNull(r.claim_amount),
  compensationAmount: numOrNull(r.compensation_amount),
  compensatedOn: r.compensated_on,
  evidence: r.evidence ?? [],
  memo: r.memo,
  createdAt: r.created_at,
});

/** 사고접수 전부 (최근 접수부터) */
export async function fetchAccidents(): Promise<Accident[]> {
  const result = await readAllPages<Row>((from, to) =>
    supabase
      .from('accidents')
      .select(COLUMNS)
      .order('reported_on', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to),
  );
  if (result.error) throw toError(result.error);
  return result.rows.map(mapRow);
}

const clean = (value: string | null) => value?.trim() || null;

const toColumns = (a: AccidentInput) => ({
  kind: a.kind,
  status: a.status,
  reported_on: a.reportedOn,
  carrier: a.carrier.trim() || 'CJ대한통운',
  invoice_no: clean(a.invoiceNo),
  order_no: clean(a.orderNo),
  shipped_on: a.shippedOn || null,
  sender_name: clean(a.senderName),
  sender_phone: clean(a.senderPhone),
  recipient: clean(a.recipient),
  recipient_phone: clean(a.recipientPhone),
  zip_code: clean(a.zipCode),
  address: clean(a.address),
  product_name: clean(a.productName),
  quantity: a.quantity,
  item_value: a.itemValue,
  last_tracking: clean(a.lastTracking),
  refund_account: clean(a.refundAccount),
  billed_fare: a.billedFare,
  normal_fare: a.normalFare,
  fare_issue: clean(a.fareIssue),
  description: clean(a.description),
  claim_amount: a.claimAmount,
  compensation_amount: a.compensationAmount,
  compensated_on: a.compensatedOn || null,
  evidence: a.evidence,
  memo: clean(a.memo),
  updated_at: new Date().toISOString(),
});

/** 새로 접수하거나 고친다. 저장된 건의 id 를 돌려준다 (파일을 붙이려고) */
export async function saveAccident(input: AccidentInput): Promise<number> {
  const columns = toColumns(input);
  const { data, error } = input.id
    ? await supabase.from('accidents').update(columns).eq('id', input.id).select('id').single()
    : await supabase.from('accidents').insert(columns).select('id').single();
  if (error) throw toError(error);
  return data.id;
}

/** 붙은 증빙 파일도 같이 지운다 */
export async function deleteAccident(id: number): Promise<void> {
  await deleteAttachmentsOf('accident', id);
  const { data, error } = await supabase.from('accidents').delete().eq('id', id).select('id');
  if (error) throw toError(error);
  if (!data?.length) throw new Error('삭제하지 못했어요. 권한을 확인해주세요');
}
