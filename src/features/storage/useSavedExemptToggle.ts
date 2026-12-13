import { useSaveStorageItems } from "@/api/queries";
import { toStorageItems, withExempt, type StorageRow } from "./calc";

/**
 * 저장된 날짜에서 제품의 보관비 제외를 켜고 끈다.
 * 그날 저장된 제품별 내역만 바꾼다 (제품 설정·다른 날·업체 기준 수량은 그대로).
 * 다음에 새로 계산하는 날은 마지막으로 저장된 날의 제외 목록을 따른다.
 */
export function useSavedExemptToggle(
  date: string,
  price: { pallet: number; rack: number },
) {
  const saveItems = useSaveStorageItems();

  const toggle = async (
    rows: StorageRow[],
    target: StorageRow,
    exempt: boolean,
  ) => {
    const next = rows.map((row) =>
      row.product.id === target.product.id
        ? withExempt(row, exempt, price)
        : row,
    );
    await saveItems.mutateAsync({ date, items: toStorageItems(date, next) });
  };

  return {
    toggle,
    isPending: saveItems.isPending,
    error: saveItems.error,
  };
}
