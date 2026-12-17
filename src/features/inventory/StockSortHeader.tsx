import { cx } from '@/lib/cx';
import * as s from '@/pages/pages.css';
import { directionOf, nextStockSort, type StockColumn, type StockSort } from './stockSort';

const SORT_MARK = { desc: ' ▼', asc: ' ▲' };
const ARIA_SORT = { desc: 'descending', asc: 'ascending' } as const;

interface StockSortHeaderProps {
  label: string;
  column: StockColumn;
  sort: StockSort;
  onSort: (sort: StockSort) => void;
}

/** 누르면 그 열의 수량으로 정렬되는 표 머리글 (창고, 합계) */
export function StockSortHeader({ label, column, sort, onSort }: StockSortHeaderProps) {
  const direction = directionOf(sort, column);
  return (
    <th className={cx(s.th, s.num)} aria-sort={direction ? ARIA_SORT[direction] : undefined}>
      <button type="button" className={s.sortButton} onClick={() => onSort(nextStockSort(sort, column))} title="눌러서 재고순 정렬">
        {label}
        {direction && SORT_MARK[direction]}
      </button>
    </th>
  );
}
