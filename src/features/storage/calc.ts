import type { LatestStorageBasis } from "@/api/storage";
import type { Product, StorageItem, Warehouse } from "@/api/types";
import type { StockMatrixRow } from "@/features/inventory/useStockMatrix";

/** 보관비를 계산하는 창고 (3PL) */
export const STORAGE_WAREHOUSE_CODE = "STARPACK";

export const findStorageWarehouse = (warehouses: Warehouse[]) =>
  warehouses.find((w) => w.code === STORAGE_WAREHOUSE_CODE);

const slots = (stock: number, capacity: number | null) =>
  stock > 0 && capacity ? Math.ceil(stock / capacity) : 0;

export interface StorageRow {
  product: Product;
  stock: number;
  palletCapacity: number | null;
  rackCapacity: number | null;
  pallets: number;
  racks: number;
  amount: number;
  exempt: boolean;
}

/**
 * 아직 저장 안 한 날에 뺄 제품.
 * 그 전 마지막으로 저장된 날에 제외했던 제품을 따른다.
 * 저장한 날이 하나도 없을 때만 예전 제품 설정(storage_exempt)을 쓴다.
 */
export function exemptIdsFor(
  latest: LatestStorageBasis | undefined,
  products: Product[],
): Set<number> {
  if (latest?.sourceDate) return new Set(latest.productIds);
  return new Set(products.filter((p) => p.storageExempt).map((p) => p.id));
}

/**
 * 제품별 보관비 계산 (스타팩 재고 기준).
 * 팔레트 수 = 올림(재고 ÷ 팔레트 적재수), 경량랙 수 = 올림(재고 ÷ 경량랙 적재수).
 * 적재수는 마지막 저장일에 남긴 값을 따르고, 그날 내역에 없는 제품만 제품 설정을 쓴다.
 */
export function computeStorageRows(
  matrix: StockMatrixRow[],
  warehouse: Warehouse,
  price: { pallet: number; rack: number },
  exemptIds: ReadonlySet<number>,
  latestCapacities: LatestStorageBasis["capacities"] = {},
): StorageRow[] {
  return matrix.map(({ product, byWarehouse }) =>
    withExempt(
      {
        product,
        stock: byWarehouse[warehouse.id] ?? 0,
        ...(latestCapacities[product.id] ?? {
          palletCapacity: product.palletCapacity,
          rackCapacity: product.rackCapacity,
        }),
      },
      exemptIds.has(product.id),
      price,
    ),
  );
}

/** 재고·적재수는 그대로 두고 제외 여부에 맞춰 팔레트·경량랙 수와 금액을 다시 계산 */
export function withExempt(
  row: Pick<StorageRow, "product" | "stock" | "palletCapacity" | "rackCapacity">,
  exempt: boolean,
  price: { pallet: number; rack: number },
): StorageRow {
  const pallets = exempt ? 0 : slots(row.stock, row.palletCapacity);
  const racks = exempt ? 0 : slots(row.stock, row.rackCapacity);
  return {
    product: row.product,
    stock: row.stock,
    palletCapacity: row.palletCapacity,
    rackCapacity: row.rackCapacity,
    pallets,
    racks,
    amount: pallets * price.pallet + racks * price.rack,
    exempt,
  };
}

/** 저장할 세부 내역 (재고가 있는 제품 + 제외한 제품. 제외 목록을 다음 날로 넘기려고 재고 0 이어도 남긴다) */
export const toStorageItems = (
  date: string,
  rows: StorageRow[],
): StorageItem[] =>
  rows
    .filter((row) => row.stock > 0 || row.exempt)
    .map((row) => ({
      storedOn: date,
      productId: row.product.id,
      stock: row.stock,
      palletCapacity: row.palletCapacity,
      rackCapacity: row.rackCapacity,
      pallets: row.pallets,
      racks: row.racks,
      amount: row.amount,
      exempt: row.exempt,
    }));
