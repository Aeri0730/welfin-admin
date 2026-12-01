import { useState } from 'react';
import {
  useDeleteMovement,
  usePartners,
  useProducts,
  useSalesChannels,
  useUpdateMovement,
  useWarehouses,
} from '@/api/queries';
import { isPending, MOVEMENT_LABEL, type Movement, type MovementType } from '@/api/types';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { SearchSelectField, SelectField, TextField } from '@/components/Field';
import { useToast } from '@/components/Toast';
import { ErrorBox } from '@/components/ui';
import { today } from '@/lib/format';
import { describeRoute } from './movement';
import * as styles from './MovementEditDialog.css';

/** ISO 시각 → <input type="datetime-local"> 값 (내 컴퓨터 시간대) */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 서로 바꿀 수 있는 유형 (조정은 유형을 못 바꿈) */
const EDITABLE_TYPES = ['inbound', 'outbound', 'transfer'] as const;

/** 유형별로 필요한 칸 */
const NEEDS: Record<MovementType, { from: boolean; to: boolean; partner: boolean; channel: boolean }> = {
  inbound: { from: false, to: true, partner: true, channel: false },
  outbound: { from: true, to: false, partner: false, channel: true },
  transfer: { from: true, to: true, partner: false, channel: false },
  adjust: { from: false, to: false, partner: false, channel: false },
};

const idText = (value: { id: number } | null) => (value ? String(value.id) : '');
const toId = (value: string) => (value ? Number(value) : null);

/** 고른 유형·창고·거래처에서 빠진 것 (없으면 null) */
function missingField(
  type: MovementType,
  fields: { fromId: string; toId: string; partnerId: string; productId: string },
): string | null {
  const needs = NEEDS[type];
  if (!fields.productId) return '제품을 골라주세요';
  if (needs.from && !fields.fromId) return '출발 창고를 골라주세요';
  if (needs.to && !fields.toId) return '도착 창고를 골라주세요';
  if (needs.partner && !fields.partnerId) return '매입처를 골라주세요';
  if (type === 'transfer' && fields.fromId === fields.toId) return '출발 창고와 도착 창고가 같아요';
  return null;
}

/**
 * 입출고 기록 한 줄 수정·삭제 (유형·제품·창고·거래처까지).
 * 입고·출고 현황, 입출고 내역에서 같이 쓴다.
 */
export function MovementEditDialog({ movement, onClose }: { movement: Movement; onClose: () => void }) {
  const toast = useToast();
  const update = useUpdateMovement();
  const remove = useDeleteMovement();
  const pending = isPending(movement);
  const warehouses = useWarehouses();
  const products = useProducts();
  const partners = usePartners();
  const salesChannels = useSalesChannels();

  const [type, setType] = useState<MovementType>(movement.type);
  const [productId, setProductId] = useState(String(movement.product.id));
  const [fromId, setFromId] = useState(idText(movement.fromWarehouse));
  const [toWarehouseId, setToWarehouseId] = useState(idText(movement.toWarehouse));
  const [partnerId, setPartnerId] = useState(idText(movement.partner));
  const [salesChannelId, setSalesChannelId] = useState(idText(movement.salesChannel));

  const [movedOn, setMovedOn] = useState(movement.movedOn);
  const [scheduledAt, setScheduledAt] = useState(movement.scheduledAt ? toLocalInput(movement.scheduledAt) : '');
  const [quantity, setQuantity] = useState(String(movement.quantity));
  const [memo, setMemo] = useState(movement.memo ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const qty = Number(quantity);
  const qtyError = !(qty > 0) ? '수량을 1개 이상 입력해주세요' : null;
  const needs = NEEDS[type];
  const invalid =
    qtyError ?? missingField(type, { fromId, toId: toWarehouseId, partnerId, productId });

  const productOptions = (products.data ?? [])
    .filter((p) => p.isActive || p.id === movement.product.id)
    .map((p) => ({ value: String(p.id), label: p.name, hint: p.sku }));
  const warehouseOptions = (warehouses.data ?? []).map((w) => (
    <option key={w.id} value={w.id}>
      {w.name}
    </option>
  ));
  const label = `${MOVEMENT_LABEL[movement.type]}${pending ? ' 예정' : ''}`;

  const handleSave = () => {
    if (invalid) return;
    update.mutate(
      {
        id: movement.id,
        type,
        movedOn,
        productId: Number(productId),
        quantity: qty,
        fromWarehouseId: needs.from ? toId(fromId) : null,
        toWarehouseId: needs.to ? toId(toWarehouseId) : null,
        partnerId: needs.partner ? toId(partnerId) : null,
        salesChannelId: needs.channel ? toId(salesChannelId) : null,
        memo,
        scheduledAt: pending && scheduledAt ? new Date(scheduledAt).toISOString() : null,
      },
      {
        onSuccess: () => {
          toast(`${label} 기록을 고쳤어요`);
          onClose();
        },
      },
    );
  };

  const handleDelete = () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    remove.mutate(movement.id, {
      onSuccess: () => {
        toast(`${label} 기록을 지웠어요`);
        onClose();
      },
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${label} 수정`}
      footer={
        <div className={styles.footer}>
          <Button variant={confirmDelete ? 'danger' : 'weak'} onClick={handleDelete} loading={remove.isPending}>
            {confirmDelete ? '정말 지울게요' : '삭제'}
          </Button>
          <span className={styles.spacer} />
          <Button variant="weak" onClick={onClose}>
            닫기
          </Button>
          <Button onClick={handleSave} disabled={Boolean(invalid)} loading={update.isPending}>
            저장
          </Button>
        </div>
      }
    >
      <div className={styles.summary}>
        <p className={styles.product}>{movement.product.name}</p>
        <p className={styles.meta}>
          {describeRoute(movement)} · {movement.createdBy}
        </p>
      </div>
      <div className={styles.fields}>
        {movement.type !== 'adjust' && (
          <SelectField label="유형" value={type} onChange={(e) => setType(e.target.value as MovementType)}>
            {EDITABLE_TYPES.map((key) => (
              <option key={key} value={key}>
                {MOVEMENT_LABEL[key]}
              </option>
            ))}
          </SelectField>
        )}
        <SearchSelectField
          label="제품"
          ariaLabel="제품"
          value={productId}
          options={productOptions}
          onChange={setProductId}
        />
        {needs.partner && (
          <SelectField label="매입처" value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
            <option value="">선택해주세요</option>
            {(partners.data ?? [])
              .filter((p) => p.isActive || String(p.id) === partnerId)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </SelectField>
        )}
        {needs.from && (
          <SelectField
            label={type === 'outbound' ? '출고 창고' : '보내는 창고'}
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
          >
            <option value="">선택해주세요</option>
            {warehouseOptions}
          </SelectField>
        )}
        {needs.to && (
          <SelectField
            label={type === 'inbound' ? '입고 창고' : '받는 창고'}
            value={toWarehouseId}
            onChange={(e) => setToWarehouseId(e.target.value)}
          >
            <option value="">선택해주세요</option>
            {warehouseOptions}
          </SelectField>
        )}
        {needs.channel && (
          <SelectField label="판매처 (선택)" value={salesChannelId} onChange={(e) => setSalesChannelId(e.target.value)}>
            <option value="">선택 안 함</option>
            {(salesChannels.data ?? [])
              .filter((c) => c.isActive || String(c.id) === salesChannelId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </SelectField>
        )}
        {pending ? (
          <TextField
            label="예정 시각"
            type="datetime-local"
            value={scheduledAt}
            onChange={(e) => e.target.value && setScheduledAt(e.target.value)}
            hint="이 시각이 지나면 재고에 반영돼요"
          />
        ) : (
          <TextField
            label="날짜"
            type="date"
            value={movedOn}
            max={today()}
            onChange={(e) => e.target.value && setMovedOn(e.target.value)}
          />
        )}
        <TextField
          label="수량"
          inputMode="numeric"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value.replace(/\D/g, '').slice(0, 7))}
          error={quantity ? qtyError : null}
        />
        <TextField label="메모" value={memo} placeholder="선택" onChange={(e) => setMemo(e.target.value)} />
      </div>
      {invalid && !qtyError && <p className={styles.warn}>{invalid}</p>}
      {confirmDelete && <p className={styles.warn}>지우면 재고에서도 이 수량만큼 되돌아가요.</p>}
      {(update.error ?? remove.error) && <ErrorBox error={update.error ?? remove.error} />}
    </Dialog>
  );
}
