import { useMemo, useState } from 'react';
import { useDeleteMovements, useMovements, useWarehouses } from '@/api/queries';
import { MOVEMENT_LABEL, type Movement, type MovementFilter, type MovementType } from '@/api/types';
import { Button } from '@/components/Button';
import { SelectField, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Badge, Card, EmptyState, ErrorBox, PageHeader, Skeleton } from '@/components/ui';
import { MovementEditDialog } from '@/features/inventory/MovementEditDialog';
import { MOVEMENT_TONE, describeRoute, signedQuantity } from '@/features/inventory/movement';
import { useToast } from '@/components/Toast';
import { cx } from '@/lib/cx';
import { downloadCsv } from '@/lib/csv';
import { addDays, formatDateLabel, formatNumber, today } from '@/lib/format';
import { matchesKeyword } from '@/lib/search';
import * as s from './pages.css';

function quantityText(m: Movement) {
  const signed = signedQuantity(m);
  if (signed > 0) return { text: `+${formatNumber(signed)}`, className: s.plus };
  if (signed < 0) return { text: formatNumber(signed), className: s.minus };
  return { text: formatNumber(m.quantity), className: undefined };
}

/** 내역에서 고른 기록들을 한꺼번에 지우는 바 (한 번 더 눌러야 지워짐) */
function BulkDeleteBar({ ids, onDone }: { ids: number[]; onDone: () => void }) {
  const toast = useToast();
  const remove = useDeleteMovements();
  const [confirm, setConfirm] = useState(false);

  const handleDelete = () => {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    remove.mutate(ids, {
      onSuccess: (count) => {
        toast(`${formatNumber(count)}건을 지웠어요`);
        setConfirm(false);
        onDone();
      },
    });
  };

  return (
    <div className={s.stack} style={{ gap: 8, marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className={s.strong}>{formatNumber(ids.length)}건 선택</span>
        <Button size="sm" variant={confirm ? 'danger' : 'weak'} onClick={handleDelete} loading={remove.isPending}>
          {confirm ? `정말 ${formatNumber(ids.length)}건 지울게요` : '선택 삭제'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          선택 해제
        </Button>
      </div>
      {confirm && <p className={s.minus}>지우면 재고에서도 그 수량만큼 되돌아가요.</p>}
      {remove.error && <ErrorBox error={remove.error} />}
    </div>
  );
}

export function HistoryPage() {
  const [from, setFrom] = useState(addDays(today(), -6));
  const [to, setTo] = useState(today());
  const [type, setType] = useState<MovementType | ''>('');
  const [warehouseId, setWarehouseId] = useState('');
  const [keyword, setKeyword] = useState('');
  const [editing, setEditing] = useState<Movement | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const filter: MovementFilter = {
    from,
    to,
    type: type || undefined,
    warehouseId: warehouseId ? Number(warehouseId) : undefined,
  };

  const warehouses = useWarehouses();
  const movements = useMovements(filter);
  const list = useMemo(
    () =>
      (movements.data ?? []).filter((m) =>
        matchesKeyword(keyword, [m.product.name, m.product.sku, describeRoute(m), m.memo, m.createdBy]),
      ),
    [movements.data, keyword],
  );

  /** 지금 목록에 보이는 것 중 고른 것만 (조건을 바꾸면 안 보이는 건 빠짐) */
  const selectedIds = list.filter((m) => selected.has(m.id)).map((m) => m.id);
  const allSelected = list.length > 0 && selectedIds.length === list.length;
  const toggle = (id: number, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const toggleAll = (on: boolean) => setSelected(on ? new Set(list.map((m) => m.id)) : new Set());

  const totals = useMemo(() => {
    const result: Record<MovementType, number> = { inbound: 0, outbound: 0, transfer: 0, adjust: 0 };
    for (const m of list) result[m.type] += m.quantity;
    return result;
  }, [list]);

  const grouped = useMemo(() => {
    const groups = new Map<string, Movement[]>();
    for (const m of list) {
      const group = groups.get(m.movedOn) ?? [];
      group.push(m);
      groups.set(m.movedOn, group);
    }
    return [...groups.entries()];
  }, [list]);

  const handleDownload = () => {
    downloadCsv(
      `입출고내역_${from}_${to}.csv`,
      ['날짜', '유형', '제품명', 'SKU', '경로', '수량', '메모', '작성자'],
      list.map((m) => [
        m.movedOn,
        MOVEMENT_LABEL[m.type],
        m.product.name,
        m.product.sku,
        describeRoute(m),
        m.quantity,
        m.memo ?? '',
        m.createdBy,
      ]),
    );
  };

  return (
    <div className={s.stack}>
      <PageHeader
        title="입출고 내역"
        description="기간과 창고별로 기록을 확인하고, 줄을 눌러 고치거나 골라서 지울 수 있어요"
        actions={
          <Button variant="weak" size="sm" onClick={handleDownload} disabled={list.length === 0}>
            <Icon name="download" size={16} />
            엑셀 다운로드
          </Button>
        }
      />

      <Card>
        <div className={s.filterBar}>
          <TextField
            label="시작일"
            type="date"
            value={from}
            max={to}
            onChange={(e) => e.target.value && setFrom(e.target.value)}
          />
          <TextField
            label="종료일"
            type="date"
            value={to}
            min={from}
            max={today()}
            onChange={(e) => e.target.value && setTo(e.target.value)}
          />
          <SelectField label="유형" value={type} onChange={(e) => setType(e.target.value as MovementType | '')}>
            <option value="">전체</option>
            {(Object.keys(MOVEMENT_LABEL) as MovementType[]).map((key) => (
              <option key={key} value={key}>
                {MOVEMENT_LABEL[key]}
              </option>
            ))}
          </SelectField>
          <SelectField label="창고" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            <option value="">전체</option>
            {(warehouses.data ?? []).map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </SelectField>
          <TextField
            label="검색"
            type="search"
            placeholder="제품 · SKU · 경로 · 메모 · 작성자"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            containerClassName={s.filterWide}
          />
        </div>
      </Card>

      <div className={s.cardGrid}>
        {(['inbound', 'outbound', 'transfer'] as const).map((key) => (
          <Card key={key}>
            <p className={s.statLabel}>{MOVEMENT_LABEL[key]} 합계</p>
            <p className={s.statValue}>
              {formatNumber(totals[key])}
              <span className={s.statUnit}>개</span>
            </p>
          </Card>
        ))}
      </div>

      {movements.error && <ErrorBox error={movements.error} />}

      <Card>
        {movements.isLoading ? (
          <div className={s.stack}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={36} />
            ))}
          </div>
        ) : list.length === 0 ? (
          <EmptyState title="기록이 없어요" description="기간이나 조건을 바꿔보세요" />
        ) : (
          <>
            {selectedIds.length > 0 ? (
              <BulkDeleteBar ids={selectedIds} onDone={() => setSelected(new Set())} />
            ) : (
              <div style={{ marginBottom: 12 }}>
                <Button size="sm" variant="weak" onClick={() => toggleAll(true)}>
                  검색 결과 전체 선택 ({formatNumber(list.length)}건)
                </Button>
              </div>
            )}
            <div className={cx(s.tableWrap, s.responsiveOnly.desktop)}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th className={s.th}>
                      <input
                        type="checkbox"
                        aria-label="전체 선택"
                        checked={allSelected}
                        onChange={(e) => toggleAll(e.target.checked)}
                      />
                    </th>
                    <th className={s.th}>날짜</th>
                    <th className={s.th}>유형</th>
                    <th className={s.th}>제품</th>
                    <th className={s.th}>경로</th>
                    <th className={cx(s.th, s.num)}>수량</th>
                    <th className={s.th}>메모</th>
                    <th className={s.th}>작성자</th>
                    <th className={s.th} />
                  </tr>
                </thead>
                <tbody>
                  {list.map((m) => {
                    const qty = quantityText(m);
                    return (
                      <tr key={m.id}>
                        <td className={s.td}>
                          <input
                            type="checkbox"
                            aria-label={`${m.product.name} 선택`}
                            checked={selected.has(m.id)}
                            onChange={(e) => toggle(m.id, e.target.checked)}
                          />
                        </td>
                        <td className={s.td}>{m.movedOn}</td>
                        <td className={s.td}>
                          <Badge tone={MOVEMENT_TONE[m.type]}>{MOVEMENT_LABEL[m.type]}</Badge>
                        </td>
                        <td className={s.td}>
                          <p className={s.strong}>{m.product.name}</p>
                          <p className={s.muted}>{m.product.sku}</p>
                        </td>
                        <td className={s.td}>{describeRoute(m)}</td>
                        <td className={cx(s.td, s.num, s.strong, qty.className)}>{qty.text}</td>
                        <td className={cx(s.td, s.wrapCell, s.muted)}>{m.memo ?? ''}</td>
                        <td className={s.td}>{m.createdBy}</td>
                        <td className={s.td}>
                          <Button variant="ghost" size="sm" onClick={() => setEditing(m)} aria-label={`${m.product.name} 수정`}>
                            <Icon name="edit" size={16} />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={s.responsiveOnly.mobile}>
              {grouped.map(([date, items]) => (
                <section key={date}>
                  <h3 className={s.groupLabel}>{formatDateLabel(date)}</h3>
                  <ul>
                    {items.map((m) => {
                      const qty = quantityText(m);
                      return (
                        <li key={m.id} className={s.listItem}>
                          <input
                            type="checkbox"
                            aria-label={`${m.product.name} 선택`}
                            checked={selected.has(m.id)}
                            onChange={(e) => toggle(m.id, e.target.checked)}
                            style={{ marginRight: 8 }}
                          />
                          <div className={s.listMain}>
                            <p className={s.listTitle}>
                              <Badge tone={MOVEMENT_TONE[m.type]}>{MOVEMENT_LABEL[m.type]}</Badge>
                              {m.product.name}
                            </p>
                            <p className={s.listMeta}>
                              {describeRoute(m)} · {m.createdBy}
                              {m.memo && ` · ${m.memo}`}
                            </p>
                          </div>
                          <span className={cx(s.listRight, qty.className)}>{qty.text}</span>
                          <Button variant="ghost" size="sm" onClick={() => setEditing(m)} aria-label={`${m.product.name} 수정`}>
                            <Icon name="edit" size={16} />
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}
      </Card>

      {editing && <MovementEditDialog key={editing.id} movement={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
