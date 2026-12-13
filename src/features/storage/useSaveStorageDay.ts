import { useSaveStorageDays, useSaveStorageItems } from "@/api/queries";
import { toStorageItems, type StorageRow } from "./calc";

/**
 * 보관비 상세의 '저장' 버튼.
 * 제품별 내역(제외 포함)을 그날 것으로 저장하고,
 * 그날 업체 기준 수량이 아직 없으면 계산한 팔레트·경량랙 수로 함께 저장한다 (있으면 그대로 둔다).
 */
export function useSaveStorageDay(date: string) {
  const saveDays = useSaveStorageDays();
  const saveItems = useSaveStorageItems();

  const save = async (
    rows: StorageRow[],
    { recorded, price }: { recorded: boolean; price: { pallet: number; rack: number } },
  ) => {
    const items = toStorageItems(date, rows);
    await saveItems.mutateAsync({ date, items });
    if (!recorded) {
      const totals = rows.reduce(
        (sum, row) => ({ pallets: sum.pallets + row.pallets, racks: sum.racks + row.racks }),
        { pallets: 0, racks: 0 },
      );
      await saveDays.mutateAsync([
        {
          storedOn: date,
          palletQty: totals.pallets,
          palletPrice: price.pallet,
          rackQty: totals.racks,
          rackPrice: price.rack,
          reportedDaily: null,
          reportedTotal: null,
        },
      ]);
    }
    return items.length;
  };

  return {
    save,
    isPending: saveDays.isPending || saveItems.isPending,
    error: saveItems.error ?? saveDays.error,
  };
}
