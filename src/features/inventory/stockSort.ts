import { PRODUCT_CATEGORY_ORDER, type Warehouse } from '@/api/types';
import type { StockMatrixRow } from './useStockMatrix';

/** 수량으로 정렬할 수 있는 열: 합계 또는 창고 id */
export type StockColumn = 'total' | Warehouse['id'];

export type StockSort =
  | { by: 'name' }
  | { by: 'season' }
  | { by: 'quantity'; column: StockColumn; direction: 'desc' | 'asc' };

const SORT_BY_NAME: StockSort = { by: 'name' };

/** 정렬 select 에 늘 있는 보기 */
const BASE_SORTS: StockSort[] = [
  SORT_BY_NAME,
  { by: 'season' },
  { by: 'quantity', column: 'total', direction: 'desc' },
  { by: 'quantity', column: 'total', direction: 'asc' },
];

export function stockSortLabel(sort: StockSort, warehouses: Warehouse[]): string {
  if (sort.by === 'name') return '이름순';
  if (sort.by === 'season') return '계절순';
  const columnName = sort.column === 'total' ? '재고' : (warehouses.find((w) => w.id === sort.column)?.name ?? '창고');
  return `${columnName} ${sort.direction === 'desc' ? '많은순' : '적은순'}`;
}

/** 정렬 select 보기. 창고 머리글로 정렬 중이면 그 정렬도 보기에 넣어 지금 상태가 보이게 한다 */
export function stockSortOptions(current: StockSort): StockSort[] {
  const isWarehouseSort = current.by === 'quantity' && current.column !== 'total';
  return isWarehouseSort ? [...BASE_SORTS, current] : BASE_SORTS;
}

/** 이 열이 지금 어느 방향으로 정렬돼 있는지. 정렬 기준이 아니면 null */
export function directionOf(sort: StockSort, column: StockColumn): 'desc' | 'asc' | null {
  return sort.by === 'quantity' && sort.column === column ? sort.direction : null;
}

/** 머리글을 누를 때마다: 많은순 → 적은순 → 이름순 */
export function nextStockSort(sort: StockSort, column: StockColumn): StockSort {
  const direction = directionOf(sort, column);
  if (direction === null) return { by: 'quantity', column, direction: 'desc' };
  if (direction === 'desc') return { by: 'quantity', column, direction: 'asc' };
  return SORT_BY_NAME;
}

const byName = (a: StockMatrixRow, b: StockMatrixRow) => a.product.name.localeCompare(b.product.name, 'ko');
const seasonRank = (row: StockMatrixRow) => PRODUCT_CATEGORY_ORDER.indexOf(row.product.category);
const quantityOf = (row: StockMatrixRow, column: StockColumn) =>
  column === 'total' ? row.total : (row.byWarehouse[column] ?? 0);

/** 순위가 같으면 이름순 */
export function compareStockRows(sort: StockSort) {
  return (a: StockMatrixRow, b: StockMatrixRow): number => {
    if (sort.by === 'name') return byName(a, b);
    if (sort.by === 'season') return seasonRank(a) - seasonRank(b) || byName(a, b);
    const ascending = quantityOf(a, sort.column) - quantityOf(b, sort.column);
    return (sort.direction === 'asc' ? ascending : -ascending) || byName(a, b);
  };
}
