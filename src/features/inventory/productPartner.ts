import type { Product } from '@/api/types';

/** 매입처 필터 값: 매입처 이름이거나 아래 둘 중 하나 */
export const ALL_PARTNERS = '__all__';
export const NO_PARTNER = '__none__';

/** 제품들에 지정된 매입처 이름들 (겹치지 않게, 가나다순) */
export function partnerNamesOf(products: Product[]): string[] {
  const names = new Set(products.flatMap((product) => product.partnerName ?? []));
  return [...names].sort((a, b) => a.localeCompare(b, 'ko'));
}

export function matchesPartner(product: Product, filter: string): boolean {
  if (filter === ALL_PARTNERS) return true;
  if (filter === NO_PARTNER) return !product.partnerName;
  return product.partnerName === filter;
}
