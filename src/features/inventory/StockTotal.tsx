import type { Warehouse } from '@/api/types';
import { formatNumber } from '@/lib/format';
import * as p from '@/pages/pages.css';
import { sumStock, type StockMatrixRow } from './useStockMatrix';

interface StockTotalProps {
  rows: StockMatrixRow[];
  warehouses: Warehouse[];
  label: string;
}

/** 표 위 재고 총합 한 줄 (전체 + 창고별) */
export function StockTotal({ rows, warehouses, label }: StockTotalProps) {
  const byWarehouse = warehouses.map((w) => `${w.name} ${formatNumber(sumStock(rows, w.id).quantity)}개`);
  return (
    <div className={p.sectionHeader}>
      <h2 className={p.sectionTitle}>
        {label} {formatNumber(sumStock(rows).quantity)}개 <span className={p.muted}>{byWarehouse.join(' · ')}</span>
      </h2>
    </div>
  );
}
