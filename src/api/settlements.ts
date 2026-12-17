import { supabase } from '@/lib/supabase';
import { isMissingColumn, readWithOptionalColumns } from './optionalColumns';
import { deleteAttachmentsOf } from './attachments';
import type { Dispatch, DispatchInput, Settlement, SettlementInput, SettlementKind, SettlementPatch } from './types';

function toError(error: { message: string; code?: string }): Error {
  if (error.code === '42P01' || error.code === 'PGRST205') {
    return new Error('정산 테이블이 없어요. supabase/migrations/0011_settlements.sql 을 실행해주세요');
  }
  if (error.code === '42501') return new Error('권한이 없어요. 관리자에게 문의해주세요');
  return new Error(error.message);
}

const SETTLEMENT_COLUMNS =
  'id, kind, agency, seller, product_text, ordered_on, order_qty, final_order_qty, return_qty, naver_qty, site_qty, sold_qty, unit_price, commission_rate, return_amount, return_shipping, total_amount, received_amount, due_on, schedule_note, memo';

interface SettlementRow {
  id: number;
  kind: SettlementKind;
  company?: string | null;
  tax_invoiced?: boolean;
  paid_on?: string | null;
  agency: string | null;
  seller: string;
  product_text: string;
  ordered_on: string | null;
  order_qty: number;
  final_order_qty: number | null;
  return_qty: number;
  naver_qty: number | null;
  site_qty: number | null;
  sold_qty: number;
  unit_price: number | string;
  commission_rate: number | string | null;
  return_amount: number | string;
  return_shipping: number | string;
  total_amount: number | string | null;
  received_amount: number | string;
  due_on: string | null;
  schedule_note: string | null;
  memo: string | null;
}

const isMissingCompany = (error: { code?: string; message: string }) => isMissingColumn(error) && /\bcompany\b/.test(error.message);

const isMissingTaxInvoicedOrPaidOn = (error: { code?: string; message: string }) =>
  isMissingColumn(error) && /\b(tax_invoiced|paid_on)\b/.test(error.message);
const MISSING_0039 = '세금계산서 · 입금 완료일 칸이 없어요. supabase/migrations/0039_settlement_tax_invoice_paid_on.sql 을 먼저 실행해주세요';

const numOrNull = (v: number | string | null) => (v === null ? null : Number(v));

export async function fetchSettlements(kind: SettlementKind): Promise<Settlement[]> {
  const load = (columns: string) =>
    supabase
      .from('settlements')
      .select(columns)
      .eq('kind', kind)
      .order('due_on', { ascending: false, nullsFirst: true })
      .order('id', { ascending: false })
      .returns<SettlementRow[]>();
  // company: 0036, tax_invoiced · paid_on: 0039
  const { data, error } = await readWithOptionalColumns(SETTLEMENT_COLUMNS, ['company', 'tax_invoiced', 'paid_on'], load);
  if (error) throw toError(error);
  return data.map((row) => ({
    id: row.id,
    kind: row.kind,
    company: row.company ?? null,
    agency: row.agency,
    seller: row.seller,
    productText: row.product_text,
    orderedOn: row.ordered_on,
    orderQty: row.order_qty,
    finalOrderQty: row.final_order_qty,
    returnQty: row.return_qty,
    naverQty: row.naver_qty,
    siteQty: row.site_qty,
    soldQty: row.sold_qty,
    unitPrice: Number(row.unit_price),
    commissionRate: numOrNull(row.commission_rate),
    returnAmount: Number(row.return_amount),
    returnShipping: Number(row.return_shipping),
    totalAmount: numOrNull(row.total_amount),
    receivedAmount: Number(row.received_amount),
    dueOn: row.due_on,
    scheduleNote: row.schedule_note,
    memo: row.memo,
    taxInvoiced: row.tax_invoiced ?? false,
    paidOn: row.paid_on ?? null,
  }));
}

/** 저장하고 그 건의 id 를 돌려준다 (새 건에 파일을 붙이려고) */
export async function saveSettlement(input: SettlementInput): Promise<number> {
  const columns = {
    kind: input.kind,
    ...(input.company !== undefined && { company: input.company || null }),
    ...(input.paidOn !== undefined && { paid_on: input.paidOn || null }),
    agency: input.agency?.trim() || null,
    seller: input.seller.trim(),
    product_text: input.productText.trim(),
    ordered_on: input.orderedOn || null,
    order_qty: input.orderQty,
    final_order_qty: input.finalOrderQty,
    return_qty: input.returnQty,
    naver_qty: input.naverQty,
    site_qty: input.siteQty,
    sold_qty: input.soldQty,
    unit_price: input.unitPrice,
    commission_rate: input.commissionRate,
    return_amount: input.returnAmount,
    return_shipping: input.returnShipping,
    total_amount: input.totalAmount,
    received_amount: input.receivedAmount,
    due_on: input.dueOn || null,
    schedule_note: input.scheduleNote?.trim() || null,
    memo: input.memo?.trim() || null,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = input.id
    ? await supabase.from('settlements').update(columns).eq('id', input.id).select('id').single()
    : await supabase.from('settlements').insert(columns).select('id').single();
  if (error && isMissingCompany(error)) {
    throw new Error('회사명 칸이 없어요. supabase/migrations/0036_settlement_company.sql 을 먼저 실행해주세요');
  }
  if (error && isMissingTaxInvoicedOrPaidOn(error)) throw new Error(MISSING_0039);
  if (error) throw toError(error);
  return data.id as number;
}

/** 표에서 바로 바꾸는 칸만 저장한다 */
export async function patchSettlement({ id, taxInvoiced, paidOn, receivedAmount }: SettlementPatch): Promise<void> {
  const columns = {
    ...(taxInvoiced !== undefined && { tax_invoiced: taxInvoiced }),
    ...(paidOn !== undefined && { paid_on: paidOn }),
    ...(receivedAmount !== undefined && { received_amount: receivedAmount }),
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from('settlements').update(columns).eq('id', id);
  if (error && isMissingTaxInvoicedOrPaidOn(error)) throw new Error(MISSING_0039);
  if (error) throw toError(error);
}

/** 건과 붙은 파일을 같이 지운다 */
export async function deleteSettlement(id: number): Promise<void> {
  const { error } = await supabase.from('settlements').delete().eq('id', id);
  if (error) throw toError(error);
  await deleteAttachmentsOf('settlement', id);
}

interface DispatchRow {
  id: number;
  kind?: string | null;
  requested_on: string | null;
  shipped_on: string | null;
  partner: string;
  product_text: string;
  quantity: number;
  items?: Array<{ product: string; quantity: number }> | null;
  vehicle_no: string | null;
  vehicle_type: string | null;
  fare: number | string;
  memo: string | null;
}

const DISPATCH_COLUMNS = 'id, requested_on, shipped_on, partner, product_text, quantity, vehicle_no, vehicle_type, fare, memo';

/** 아직 실행하지 않은 마이그레이션의 칸에 쓸 때 나는 오류 */
const isMissingItems = (error: { code?: string; message: string }) => isMissingColumn(error) && /items/.test(error.message);
const isMissingKind = (error: { code?: string; message: string }) => isMissingColumn(error) && /\.kind\b|'kind'/.test(error.message);

export async function fetchDispatches(): Promise<Dispatch[]> {
  const load = (columns: string) =>
    supabase
      .from('dispatches')
      .select(columns)
      .order('shipped_on', { ascending: false, nullsFirst: true })
      .order('id', { ascending: false })
      .returns<DispatchRow[]>();
  // items: 0023, kind: 0034
  const { data, error } = await readWithOptionalColumns(DISPATCH_COLUMNS, ['items', 'kind'], load);
  if (error) throw toError(error);
  return data.map((row) => ({
    id: row.id,
    kind: row.kind ?? null,
    requestedOn: row.requested_on,
    shippedOn: row.shipped_on,
    partner: row.partner,
    productText: row.product_text,
    quantity: row.quantity,
    items: row.items?.length
      ? row.items.map((i) => ({ productText: i.product, quantity: Number(i.quantity) || 0 }))
      : [{ productText: row.product_text, quantity: row.quantity }],
    vehicleNo: row.vehicle_no,
    vehicleType: row.vehicle_type,
    fare: Number(row.fare),
    memo: row.memo,
  }));
}

/** 저장하고 그 건의 id 를 돌려준다 (새 건에 파일을 붙이려고) */
export async function saveDispatch(input: DispatchInput): Promise<number> {
  const items = input.items
    .map((i) => ({ product: i.productText.trim(), quantity: i.quantity }))
    .filter((i) => i.product);
  const columns = {
    kind: input.kind?.trim() || null,
    requested_on: input.requestedOn || null,
    shipped_on: input.shippedOn || null,
    partner: input.partner.trim(),
    // 검색·엑셀용 요약
    product_text: items.map((i) => i.product).join(' / '),
    quantity: items.reduce((sum, i) => sum + i.quantity, 0),
    vehicle_no: input.vehicleNo?.trim() || null,
    vehicle_type: input.vehicleType?.trim() || null,
    fare: input.fare,
    memo: input.memo?.trim() || null,
    updated_at: new Date().toISOString(),
  };
  const write = (row: Record<string, unknown>) =>
    (input.id
      ? supabase.from('dispatches').update(row).eq('id', input.id)
      : supabase.from('dispatches').insert(row)
    )
      .select('id')
      .single();
  let { data, error } = await write({ ...columns, items });
  if (error && isMissingItems(error)) {
    if (items.length > 1) {
      throw new Error('상품 여러 개를 저장할 칸이 없어요. supabase/migrations/0023_dispatch_items.sql 을 먼저 실행해주세요');
    }
    ({ data, error } = await write(columns));
  }
  if (error && isMissingKind(error)) {
    throw new Error('배차 종류 칸이 없어요. supabase/migrations/0034_dispatch_kind.sql 을 먼저 실행해주세요');
  }
  if (error) throw toError(error);
  return (data as { id: number }).id;
}

/** 건과 붙은 파일을 같이 지운다 */
export async function deleteDispatch(id: number): Promise<void> {
  const { error } = await supabase.from('dispatches').delete().eq('id', id);
  if (error) throw toError(error);
  await deleteAttachmentsOf('dispatch', id);
}
