import { useMemo, useState } from "react";
import {
  useLatestStorageBasis,
  useProducts,
  useStorageItems,
  useUpdateProduct,
} from "@/api/queries";
import type { Product, ProductPatch, StorageDay } from "@/api/types";
import { Badge, Card, EmptyState, ErrorBox, Skeleton } from "@/components/ui";
import { useStockMatrix } from "@/features/inventory/useStockMatrix";
import { cx } from "@/lib/cx";
import { downloadCsv } from "@/lib/csv";
import { formatDateLabel, formatNumber } from "@/lib/format";
import { matchesKeyword } from "@/lib/search";
import { TextField } from "@/components/Field";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { useToast } from "@/components/Toast";
import * as p from "@/pages/pages.css";
import * as s from "@/pages/StoragePage.css";
import { StickyMemo } from "./StickyMemo";
import { useSaveStorageDay } from "./useSaveStorageDay";
import { useSavedExemptToggle } from "./useSavedExemptToggle";
import { useSavedRowEdit, type StorageRowField } from "./useSavedRowEdit";
import {
  computeStorageRows,
  exemptIdsFor,
  findStorageWarehouse,
  type StorageRow,
} from "./calc";

/** 상품코드 → 이름 순 */
const byCode = (a: StorageRow, b: StorageRow) =>
  (a.product.ezadminCode ?? "~").localeCompare(b.product.ezadminCode ?? "~") ||
  a.product.name.localeCompare(b.product.name);

/** 적재수 입력: 바뀐 값만 포커스가 빠질 때 저장 */
function NumberCell({
  value,
  label,
  onCommit,
}: {
  value: number | null;
  label: string;
  onCommit: (value: number | null) => void;
}) {
  const [text, setText] = useState(value ? String(value) : "");
  return (
    <input
      className={s.capInput}
      inputMode="numeric"
      aria-label={label}
      value={text}
      placeholder="-"
      onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 6))}
      onBlur={() => {
        const next = text ? Number(text) : null;
        if ((next || null) !== (value || null)) onCommit(next);
      }}
    />
  );
}

function CodeCell({
  value,
  onCommit,
}: {
  value: string | null;
  onCommit: (value: string | null) => void;
}) {
  const [text, setText] = useState(value ?? "");
  return (
    <input
      className={s.codeInput}
      aria-label="이지어드민 상품코드"
      value={text}
      placeholder="-"
      onChange={(e) => setText(e.target.value.slice(0, 20))}
      onBlur={() => {
        const next = text.trim() || null;
        if (next !== value) onCommit(next);
      }}
    />
  );
}

interface StorageProductsProps {
  date: string;
  /** 그날 업체가 알려준 팔레트·경량랙 수 (비교용) */
  reported?: StorageDay;
  /** 그날 메모 (한 줄 = 메모지 한 장) */
  memo: string | null;
  /** 그날 기록이 없을 때 쓰는 단가 (가장 최근 기록의 단가) */
  fallbackPrice: { pallet: number; rack: number };
}

/**
 * 제품별 보관비 계산표 (스타팩 재고 기준).
 * 팔레트 수 = 올림(재고 ÷ 팔레트 적재수), 경량랙 수 = 올림(재고 ÷ 경량랙 적재수).
 */
export function StorageProducts({
  date,
  reported,
  memo,
  fallbackPrice,
}: StorageProductsProps) {
  const toast = useToast();
  const {
    rows: matrix,
    warehouses,
    isLoading: matrixLoading,
    error: matrixError,
  } = useStockMatrix(date);
  const products = useProducts();
  const items = useStorageItems(date);
  const update = useUpdateProduct();
  const [showAll, setShowAll] = useState(false);
  const [keyword, setKeyword] = useState("");

  const warehouse = findStorageWarehouse(warehouses);
  const palletPrice = reported?.palletPrice ?? fallbackPrice.pallet;
  const rackPrice = reported?.rackPrice ?? fallbackPrice.rack;
  /** 보관비 저장 때 남긴 내역이 있으면 그걸 보여주고, 없으면 그날 재고로 계산 */
  const snapshot = (items.data ?? []).length > 0;
  /** 아직 저장 안 한 날: 그 전 마지막 저장일에 제외했던 제품을 빼고, 여기서 바꾼 것은 저장 전까지 화면에만 */
  const latestBasis = useLatestStorageBasis(date);
  const [exemptOverrides, setExemptOverrides] = useState<Map<number, boolean>>(
    () => new Map(),
  );
  const exemptIds = useMemo(() => {
    const ids = exemptIdsFor(latestBasis.data, products.data ?? []);
    for (const [id, exempt] of exemptOverrides) {
      if (exempt) ids.add(id);
      else ids.delete(id);
    }
    return ids;
  }, [latestBasis.data, products.data, exemptOverrides]);
  /** 적재수: 마지막 저장일 값 + 여기서 고친 값 (고친 값은 제품 설정에도 저장) */
  const [capacityOverrides, setCapacityOverrides] = useState<
    Record<number, { palletCapacity: number | null; rackCapacity: number | null }>
  >({});
  const capacities = useMemo(
    () => ({ ...latestBasis.data?.capacities, ...capacityOverrides }),
    [latestBasis.data, capacityOverrides],
  );
  const isLoading =
    matrixLoading || items.isLoading || products.isLoading || latestBasis.isLoading;
  const error = matrixError ?? items.error ?? products.error ?? latestBasis.error;

  /** 그날 재고로 계산한 전체 (저장 버튼은 '모든 제품' 보기와 상관없이 이걸 저장) */
  const computedAll = useMemo<StorageRow[]>(() => {
    if (snapshot || !warehouse) return [];
    return computeStorageRows(
      matrix,
      warehouse,
      { pallet: palletPrice, rack: rackPrice },
      exemptIds,
      capacities,
    );
  }, [snapshot, matrix, warehouse, palletPrice, rackPrice, exemptIds, capacities]);

  const rows = useMemo<StorageRow[]>(() => {
    if (snapshot) {
      const productById = new Map(
        (products.data ?? []).map((product) => [product.id, product]),
      );
      return (items.data ?? [])
        .flatMap((item) => {
          const product = productById.get(item.productId);
          return product ? [{ ...item, product }] : [];
        })
        .sort(byCode);
    }
    return computedAll
      .filter((row) => showAll || row.stock > 0 || row.product.ezadminCode)
      .sort(byCode);
  }, [snapshot, items.data, products.data, computedAll, showAll]);

  /** 표에 보이는 줄 (합계·저장은 검색과 상관없이 전체) */
  const shown = rows.filter((row) =>
    matchesKeyword(keyword, [
      row.product.name,
      row.product.sku,
      row.product.ezadminCode,
    ]),
  );

  const totals = rows.reduce(
    (sum, row) => ({
      pallets: sum.pallets + row.pallets,
      racks: sum.racks + row.racks,
      amount: sum.amount + row.amount,
    }),
    { pallets: 0, racks: 0, amount: 0 },
  );
  const noCapacity = rows.filter(
    (row) =>
      row.stock > 0 && !row.exempt && !row.palletCapacity && !row.rackCapacity,
  );

  const patch = (product: Product, change: ProductPatch) =>
    update.mutate({ id: product.id, patch: change });

  /** 아직 저장 안 한 날의 적재수 고치기: 이 날 계산에 바로 쓰고, 제품 설정에도 저장 */
  const patchCapacity = (
    row: StorageRow,
    change: Partial<Pick<StorageRow, "palletCapacity" | "rackCapacity">>,
  ) => {
    setCapacityOverrides((prev) => ({
      ...prev,
      [row.product.id]: {
        palletCapacity: row.palletCapacity,
        rackCapacity: row.rackCapacity,
        ...change,
      },
    }));
    patch(row.product, change);
  };

  const savedExempt = useSavedExemptToggle(date, {
    pallet: palletPrice,
    rack: rackPrice,
  });
  const rowEdit = useSavedRowEdit(date, {
    pallet: palletPrice,
    rack: rackPrice,
  });
  /** 그날 내역의 숫자를 수기로 고치는 칸 (바꾼 값은 그날 내역으로 저장) */
  const editCell = (row: StorageRow, field: StorageRowField, label: string) => (
    <NumberCell
      key={`${field}-${row[field] ?? ""}`}
      label={`${row.product.name} ${label}`}
      value={row[field]}
      onCommit={(v) => rowEdit.edit(rows, row, field, v)}
    />
  );

  /** 저장된 날은 그날 내역만 바로 고치고, 아직 저장 전이면 화면에만 반영 (저장 버튼으로 저장) */
  const setExempt = (row: StorageRow, exempt: boolean) => {
    if (snapshot) {
      savedExempt.toggle(rows, row, exempt).catch(() => {
        // 오류는 아래 ErrorBox 로 보여줌
      });
      return;
    }
    setExemptOverrides((prev) => new Map(prev).set(row.product.id, exempt));
  };

  const saveDay = useSaveStorageDay(date);
  const handleSaveDay = () => {
    saveDay
      .save(snapshot ? rows : computedAll, {
        recorded: Boolean(reported),
        price: { pallet: palletPrice, rack: rackPrice },
      })
      .then((count) => {
        setExemptOverrides(new Map());
        toast(
          reported
            ? `${formatDateLabel(date)} 제품별 내역 ${count}개를 저장했어요`
            : `${formatDateLabel(date)} 보관비와 제품별 내역 ${count}개를 저장했어요`,
        );
      })
      .catch(() => {
        // 오류는 아래 ErrorBox 로 보여줌
      });
  };

  const handleDownload = () =>
    downloadCsv(
      `보관비_제품별_${date}.csv`,
      [
        "상품코드",
        "상품명",
        "SKU",
        "정상재고",
        "팔레트 적재",
        "경량랙 적재",
        "팔레트 수",
        "경량랙 수",
        "보관비",
        "제외",
      ],
      rows.map((row) => [
        row.product.ezadminCode ?? "",
        row.product.name,
        row.product.sku,
        row.stock,
        row.palletCapacity ?? "",
        row.rackCapacity ?? "",
        row.pallets,
        row.racks,
        row.amount,
        row.exempt ? "제외" : "",
      ]),
    );

  const diffBadge = (computed: number, reportedValue: number | undefined) => {
    if (reportedValue === undefined) return null;
    const diff = computed - reportedValue;
    if (diff === 0) return <Badge tone="green">일치</Badge>;
    return (
      <Badge tone="orange">
        {diff > 0 ? `계산이 ${diff} 많음` : `계산이 ${-diff} 적음`}
      </Badge>
    );
  };

  return (
    <Card>
      <div className={s.productsHead}>
        <div>
          <h2 className={s.sectionTitle}>
            {formatDateLabel(date)} 일일 보관비 전체 내역
          </h2>
          <p className={s.help}>
            {snapshot ? (
              <>
                <Badge tone="green">저장된 내역</Badge> 보관비 저장 때의{" "}
                {warehouse?.name ?? "스타팩"} 재고 기준 · 부가세 포함
              </>
            ) : (
              `${warehouse?.name ?? "스타팩"} ${formatDateLabel(date)} 재고로 계산 (아직 저장 안 됨) · 부가세 포함`
            )}
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            {!snapshot && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowAll((v) => !v)}
              >
                {showAll ? "보관 대상만" : "모든 제품"}
              </Button>
            )}
            <Button
              size="sm"
              variant="weak"
              onClick={handleDownload}
              disabled={rows.length === 0}
            >
              <Icon name="download" size={16} />
              엑셀
            </Button>
            <Button
              size="sm"
              onClick={handleSaveDay}
              loading={saveDay.isPending}
              disabled={isLoading || rows.length === 0}
            >
              <Icon name="check" size={16} />
              저장
            </Button>
          </div>
        </div>
        <StickyMemo key={date} date={date} memo={memo} />
      </div>

      <div className={s.compare}>
        <span>
          계산: 팔레트 <b>{formatNumber(totals.pallets)}</b> · 경량랙{" "}
          <b>{formatNumber(totals.racks)}</b> ·{" "}
          <b>{formatNumber(totals.amount)}원</b>
        </span>
        {reported && (
          <>
            <span>
              / 업체: 팔레트 {formatNumber(reported.palletQty)} · 경량랙{" "}
              {formatNumber(reported.rackQty)}
            </span>
            {diffBadge(totals.pallets, reported.palletQty)}
          </>
        )}
      </div>
      <p className={s.help}>
        {snapshot
          ? "저장 시점의 재고·적재수예요. 재고·적재수·팔레트/경량랙 수는 칸을 고친 뒤 다른 곳을 누르면 그날 내역에 저장돼요. '제외'는 이 날에만 적용되고, 다음에 새로 저장하는 날은 마지막으로 저장된 날의 제외 목록을 따라가요 (업체 기준 수량은 그대로). "
          : `적재수·상품코드는 칸을 고친 뒤 다른 곳을 누르면 저장돼요. '제외'·적재수는 ${latestBasis.data?.sourceDate ? `마지막 저장일(${formatDateLabel(latestBasis.data.sourceDate)})` : "제품 설정"} 기준으로 채웠고, 바꾼 뒤 '저장'을 눌러야 이 날 내역으로 남아요.`}
        {noCapacity.length > 0 && (
          <span className={s.warn}>
            {" "}
            적재수가 없는 재고 {noCapacity.length}개는 계산에서 빠졌어요.
          </span>
        )}
      </p>

      {rows.length > 0 && (
        <TextField
          label="검색"
          type="search"
          containerClassName={s.searchField}
          placeholder="상품명 · SKU · 상품코드"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      )}

      {error && <ErrorBox error={error} />}
      {update.error && <ErrorBox error={update.error} />}
      {savedExempt.error && <ErrorBox error={savedExempt.error} />}
      {saveDay.error && <ErrorBox error={saveDay.error} />}
      {rowEdit.error && <ErrorBox error={rowEdit.error} />}

      {isLoading ? (
        <div className={p.stack} style={{ marginTop: 12 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={36} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="보관 중인 제품이 없어요" />
      ) : (
        <>
          <div
            className={cx(p.tableWrap, p.responsiveOnly.desktop)}
            style={{ marginTop: 8 }}
          >
            <table className={p.table}>
              <thead>
                <tr>
                  <th className={p.th}>상품코드</th>
                  <th className={p.th}>상품명</th>
                  <th className={cx(p.th, p.num)}>정상재고</th>
                  <th className={cx(p.th, p.num)}>팔레트 적재</th>
                  <th className={cx(p.th, p.num)}>경량랙 적재</th>
                  <th className={cx(p.th, p.num)}>팔레트 수</th>
                  <th className={cx(p.th, p.num)}>경량랙 수</th>
                  <th className={cx(p.th, p.num)}>보관비</th>
                  <th className={p.th}>제외</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((row) => (
                  <tr
                    key={row.product.id}
                    className={cx(row.exempt && s.exemptRow)}
                  >
                    <td className={cx(p.td, s.compactTd)}>
                      <CodeCell
                        value={row.product.ezadminCode}
                        onCommit={(v) => patch(row.product, { ezadminCode: v })}
                      />
                    </td>
                    <td className={cx(p.td, s.compactTd)}>
                      <div className={p.strong}>{row.product.name}</div>
                      <div className={p.muted}>{row.product.sku}</div>
                    </td>
                    <td className={cx(p.td, s.compactTd, p.num)}>
                      {editCell(row, "stock", "정상재고")}
                    </td>
                    <td className={cx(p.td, s.compactTd, p.num)}>
                      {snapshot ? (
                        editCell(row, "palletCapacity", "팔레트 적재수")
                      ) : (
                        <NumberCell
                          label={`${row.product.name} 팔레트 적재수`}
                          value={row.palletCapacity}
                          onCommit={(v) => patchCapacity(row, { palletCapacity: v })}
                        />
                      )}
                    </td>
                    <td className={cx(p.td, s.compactTd, p.num)}>
                      {snapshot ? (
                        editCell(row, "rackCapacity", "경량랙 적재수")
                      ) : (
                        <NumberCell
                          label={`${row.product.name} 경량랙 적재수`}
                          value={row.rackCapacity}
                          onCommit={(v) => patchCapacity(row, { rackCapacity: v })}
                        />
                      )}
                    </td>
                    <td className={cx(p.td, s.compactTd, p.num)}>
                      {editCell(row, "pallets", "팔레트 수")}
                    </td>
                    <td className={cx(p.td, s.compactTd, p.num)}>
                      {editCell(row, "racks", "경량랙 수")}
                    </td>
                    <td className={cx(p.td, s.compactTd, p.num, p.strong)}>
                      {row.amount ? (
                        formatNumber(row.amount)
                      ) : (
                        <span className={s.missing}>-</span>
                      )}
                    </td>
                    <td className={cx(p.td, s.compactTd)}>
                      <input
                        type="checkbox"
                        aria-label={`${row.product.name} 보관비 제외`}
                        checked={row.exempt}
                        disabled={savedExempt.isPending}
                        onChange={(e) => setExempt(row, e.target.checked)}
                      />
                    </td>
                  </tr>
                ))}
                <tr className={s.footRow}>
                  <td className={cx(p.td, s.compactTd)} colSpan={5}>
                    합계
                  </td>
                  <td className={cx(p.td, s.compactTd, p.num)}>
                    {formatNumber(totals.pallets)}
                  </td>
                  <td className={cx(p.td, s.compactTd, p.num)}>
                    {formatNumber(totals.racks)}
                  </td>
                  <td className={cx(p.td, s.compactTd, p.num)}>
                    {formatNumber(totals.amount)}
                  </td>
                  <td className={cx(p.td, s.compactTd)} />
                </tr>
              </tbody>
            </table>
          </div>

          <div className={p.responsiveOnly.mobile}>
            {shown.map((row) => (
              <div
                key={row.product.id}
                className={cx(s.productCard, row.exempt && s.exemptRow)}
              >
                <div className={s.productCardTop}>
                  <span>
                    {row.product.name}
                    {row.product.ezadminCode && (
                      <span className={p.muted}>
                        {" "}
                        · {row.product.ezadminCode}
                      </span>
                    )}
                  </span>
                  <span>
                    {row.amount ? `${formatNumber(row.amount)}원` : "-"}
                  </span>
                </div>
                <div className={s.productCardInputs}>
                  <span>재고</span>
                  {editCell(row, "stock", "정상재고")}
                  {snapshot ? (
                    <>
                      <span>팔레트 적재</span>
                      {editCell(row, "palletCapacity", "팔레트 적재수")}
                      <span>랙 적재</span>
                      {editCell(row, "rackCapacity", "경량랙 적재수")}
                      <label>
                        <input
                          type="checkbox"
                          checked={row.exempt}
                          disabled={savedExempt.isPending}
                          onChange={(e) => setExempt(row, e.target.checked)}
                        />{" "}
                        제외
                      </label>
                    </>
                  ) : (
                    <>
                      <span>팔레트</span>
                      <NumberCell
                        label={`${row.product.name} 팔레트 적재수`}
                        value={row.palletCapacity}
                        onCommit={(v) => patchCapacity(row, { palletCapacity: v })}
                      />
                      <span>랙</span>
                      <NumberCell
                        label={`${row.product.name} 경량랙 적재수`}
                        value={row.rackCapacity}
                        onCommit={(v) => patchCapacity(row, { rackCapacity: v })}
                      />
                      <label>
                        <input
                          type="checkbox"
                          checked={row.exempt}
                          onChange={(e) => setExempt(row, e.target.checked)}
                        />{" "}
                        제외
                      </label>
                    </>
                  )}
                </div>
                <div className={s.productCardInputs} style={{ marginTop: 4 }}>
                  <span>팔레트 수</span>
                  {editCell(row, "pallets", "팔레트 수")}
                  <span>경량랙 수</span>
                  {editCell(row, "racks", "경량랙 수")}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
