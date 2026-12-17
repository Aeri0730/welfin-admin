import type { Product, ReturnHistoryItem, ReturnKind } from '@/api/types';
import { REASONS_BY_KIND, RETURN_REASON_CODES, RETURN_REASON_LABEL, reasonCodeOf, type ReturnReasonCode } from './reasons';

/** 새 창으로 여는 제품별 회수 사유 화면 주소 */
export const productReturnsPath = (productId: Product['id']) => `/settings/products/${productId}/returns`;

const squash = (text: string) => text.replace(/\s+/g, '').toUpperCase();

/** 이 제품의 회수 건인지. 품번으로 찾고, 품번이 없는 건은 적힌 제품명으로 찾는다 */
export function isReturnOf(product: Product, item: ReturnHistoryItem): boolean {
  if (item.sku) return item.sku.toUpperCase() === product.sku.toUpperCase();
  return squash(item.productText).includes(squash(product.name));
}

/** 사유마다 정해진 색 (반품·교환 그래프에서 같은 사유는 같은 색) */
const REASON_COLOR: Record<ReturnReasonCode, string> = {
  A1: '#3182F6',
  A2: '#F47230',
  A3: '#00B894',
  A4: '#F2A600',
  A5: '#EE7FAC',
  A6: '#6A4CE2',
  A7: '#8B95A1',
};
const UNCLASSIFIED = { key: 'none', label: '미분류', color: '#D1D6DB' };

export interface ReasonSlice {
  key: string;
  label: string;
  color: string;
  count: number;
}

/** 구분(반품/교환) 하나의 사유별 건수 */
export function reasonSlices(items: ReturnHistoryItem[], kind: ReturnKind): ReasonSlice[] {
  return countByReason(items.filter((item) => item.kind === kind).map(reasonCodeOf));
}

/** 반품 + 교환 사유별 건수. 교환에 없는 사유(단순변심, 오배송·지연)는 기타로 센다 */
export function combinedReasonSlices(items: ReturnHistoryItem[]): ReasonSlice[] {
  const toCommonReason = (code: ReturnReasonCode | null) =>
    code === null || REASONS_BY_KIND.exchange.includes(code) ? code : 'A7';
  return countByReason(
    items.filter((item) => item.kind === 'return' || item.kind === 'exchange').map((item) => toCommonReason(reasonCodeOf(item))),
  );
}

/** 0건인 사유는 뺀다 */
function countByReason(codes: (ReturnReasonCode | null)[]): ReasonSlice[] {
  const countOf = (code: ReturnReasonCode | null) => codes.filter((c) => c === code).length;
  return [
    ...RETURN_REASON_CODES.map((code) => ({
      key: code,
      label: RETURN_REASON_LABEL[code],
      color: REASON_COLOR[code],
      count: countOf(code),
    })),
    { ...UNCLASSIFIED, count: countOf(null) },
  ].filter((slice) => slice.count > 0);
}
