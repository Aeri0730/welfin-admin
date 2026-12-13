import { useSaveStorageItems } from "@/api/queries";
import type { StorageItem } from "@/api/types";
import { withExempt, type StorageRow } from "./calc";

/** 수기로 고칠 수 있는 칸 */
export type StorageRowField =
  | "stock"
  | "palletCapacity"
  | "rackCapacity"
  | "pallets"
  | "racks";

/**
 * 한 줄에 수기 값을 반영한다.
 * 재고·적재수를 고치면 팔레트·경량랙 수를 다시 계산하고,
 * 팔레트·경량랙 수를 직접 고치면 그 값 그대로 금액만 다시 계산한다.
 */
function applyEdit(
  row: StorageRow,
  field: StorageRowField,
  value: number | null,
  price: { pallet: number; rack: number },
): StorageRow {
  if (field === "pallets" || field === "racks") {
    const next = { ...row, [field]: value ?? 0 };
    return {
      ...next,
      amount: next.pallets * price.pallet + next.racks * price.rack,
    };
  }
  const base =
    field === "stock"
      ? { ...row, stock: value ?? 0 }
      : { ...row, [field]: value };
  return withExempt(base, row.exempt, price);
}

const toItem = (date: string, row: StorageRow): StorageItem => ({
  storedOn: date,
  productId: row.product.id,
  stock: row.stock,
  palletCapacity: row.palletCapacity,
  rackCapacity: row.rackCapacity,
  pallets: row.pallets,
  racks: row.racks,
  amount: row.amount,
  exempt: row.exempt,
});

/**
 * 보관비 상세에서 그날 제품별 내역을 수기로 고친다.
 * 그날 내역만 바꾸고 제품 설정·업체 기준 수량은 건드리지 않는다.
 */
export function useSavedRowEdit(
  date: string,
  price: { pallet: number; rack: number },
) {
  const saveItems = useSaveStorageItems();

  const edit = (
    rows: StorageRow[],
    target: StorageRow,
    field: StorageRowField,
    value: number | null,
  ) => {
    const next = rows.map((row) =>
      row.product.id === target.product.id
        ? applyEdit(row, field, value, price)
        : row,
    );
    const items = next
      .filter((row) => row.stock > 0 || row.pallets > 0 || row.racks > 0 || row.exempt)
      .map((row) => toItem(date, row));
    saveItems.mutate({ date, items });
  };

  return { edit, isPending: saveItems.isPending, error: saveItems.error };
}
