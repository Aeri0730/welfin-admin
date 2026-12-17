import type { Product } from '@/api/types';

/** 제조사 필터 값: 제조사 이름이거나 아래 둘 중 하나 */
export const ALL_MANUFACTURERS = '__all__';
export const NO_MANUFACTURER = '__none__';

/** 등록된 제조사 이름들 (겹치지 않게, 가나다순) */
export function manufacturerNames(products: Product[]): string[] {
  const names = new Set(products.flatMap((product) => product.manufacturer ?? []));
  return [...names].sort((a, b) => a.localeCompare(b, 'ko'));
}

export function matchesManufacturer(product: Product, filter: string): boolean {
  if (filter === ALL_MANUFACTURERS) return true;
  if (filter === NO_MANUFACTURER) return !product.manufacturer;
  return product.manufacturer === filter;
}
