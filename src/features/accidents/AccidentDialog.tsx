import { useEffect, useRef, useState } from 'react';
import type { Accident, AccidentKind, AccidentStatus } from '@/api/accidents';
import type { Attachment } from '@/api/attachments';
import { useDeleteAccident, useSaveAccident } from '@/api/queries';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { DropdownField, TextAreaField, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { ErrorBox } from '@/components/ui';
import { AttachmentPicker } from '@/features/attachments/AttachmentPicker';
import { useUploadAfterSave } from '@/features/attachments/useUploadAfterSave';
import { ProductNameField } from '@/features/settlement/ProductNameField';
import { loadPostcode, openPostcodePopup } from '@/lib/postcode';
import { today } from '@/lib/format';
import { DamageFields, FareFields, LossFields } from './AccidentKindFields';
import {
  ACCIDENT_KIND_LABEL,
  ACCIDENT_KINDS,
  ACCIDENT_STATUS_LABEL,
  ACCIDENT_STATUSES,
  CARRIERS,
  EVIDENCE_CHECKLIST,
} from './kinds';
import { initialForm, money, onlyDigits, problemOf, toInput, type AccidentForm, type SetAccidentForm } from './form';
import * as s from './accidents.css';

/** 보기 + (보기에 없는) 지금 값 */
const optionsWith = (list: string[], current: string) =>
  (current && !list.includes(current) ? [current, ...list] : list).map((v) => ({ value: v, label: v }));

interface AccidentDialogProps {
  item: Accident | null;
  savedFiles: Attachment[];
  onClose: () => void;
}

/** 사고 접수하기 / 접수 건 수정 (발주 신청 모달과 같은 모양) */
export function AccidentDialog({ item, savedFiles, onClose }: AccidentDialogProps) {
  const toast = useToast();
  const save = useSaveAccident();
  const remove = useDeleteAccident();
  const upload = useUploadAfterSave('accident');
  const [f, setF] = useState(() => initialForm(item));
  const set: SetAccidentForm = (patch) => setF((prev) => ({ ...prev, ...patch }));
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = () => {
    const message = problemOf(f);
    setProblem(message);
    if (message) return;
    save.mutate(toInput(f, item?.id), {
      onSuccess: (id) =>
        upload.run(id, pendingFiles, () => {
          toast(item ? '저장했어요' : '사고를 접수했어요');
          onClose();
        }),
    });
  };

  const handleDelete = () => {
    if (!item) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    remove.mutate(item.id, {
      onSuccess: () => {
        toast('삭제했어요');
        onClose();
      },
    });
  };

  const error = problem ? new Error(problem) : (save.error ?? upload.error ?? remove.error);

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={item ? '사고접수 수정' : '사고 접수하기'}
      footer={
        <div className={s.footer}>
          {item && (
            <Button variant="danger" onClick={handleDelete} loading={remove.isPending}>
              {confirmDelete ? '정말 삭제' : '삭제'}
            </Button>
          )}
          <span className={s.spacer} />
          <Button variant="weak" onClick={onClose}>
            닫기
          </Button>
          <Button onClick={handleSave} loading={save.isPending || upload.isPending}>
            {item ? '저장' : '접수하기'}
          </Button>
        </div>
      }
    >
      <div className={s.formGrid}>
        <KindPicker value={f.kind} onChange={(kind) => set({ kind })} />

        <p className={s.groupTitle}>접수</p>
        <TextField label="접수일" type="date" value={f.reportedOn} onChange={(e) => e.target.value && set({ reportedOn: e.target.value })} />
        <DropdownField
          label="처리 상태"
          value={f.status}
          options={ACCIDENT_STATUSES.map((key) => ({ value: key, label: ACCIDENT_STATUS_LABEL[key] }))}
          onChange={(status) => set({ status: status as AccidentStatus })}
        />
        <DropdownField
          label="택배사"
          value={f.carrier}
          options={optionsWith(CARRIERS, f.carrier)}
          onChange={(carrier) => set({ carrier })}
          custom={{ title: '보기에 없으면 직접 입력', placeholder: '예: 경동택배', maxLength: 20 }}
        />
        <TextField
          label="운송장 번호"
          inputMode="numeric"
          value={f.invoiceNo}
          onChange={(e) => set({ invoiceNo: e.target.value.replace(/[^0-9A-Za-z-]/g, '') })}
        />
        <TextField label="주문번호" placeholder="자사 주문번호" value={f.orderNo} onChange={(e) => set({ orderNo: e.target.value })} />
        <TextField
          label={f.kind === 'fare' ? '택배 접수일' : '발송일'}
          type="date"
          max={today()}
          value={f.shippedOn}
          onChange={(e) => set({ shippedOn: e.target.value })}
        />

        {f.kind !== 'fare' && <ShipmentFields f={f} set={set} />}
        {f.kind === 'loss' && <LossFields f={f} set={set} />}
        {f.kind === 'damage' && <DamageFields f={f} set={set} />}
        {f.kind === 'fare' && <FareFields f={f} set={set} />}

        <p className={s.groupTitle}>사고 내용 · 보상</p>
        <TextAreaField
          label="사고 내용"
          containerClassName={s.full}
          rows={3}
          placeholder={DESCRIPTION_PLACEHOLDER[f.kind]}
          value={f.description}
          onChange={(e) => set({ description: e.target.value })}
        />
        <TextField
          label="사고 금액 (보상 요청, 원)"
          inputMode="numeric"
          value={money(f.claimAmount)}
          onChange={(e) => set({ claimAmount: onlyDigits(e.target.value, 12) })}
        />
        <TextField
          label="보상 금액 (최종, 원)"
          inputMode="numeric"
          value={money(f.compensationAmount)}
          onChange={(e) => set({ compensationAmount: onlyDigits(e.target.value, 12) })}
        />
        {f.status === 'compensated' && (
          <TextField
            label="보상일"
            type="date"
            value={f.compensatedOn}
            onChange={(e) => set({ compensatedOn: e.target.value })}
            hint="비워두면 오늘로 저장돼요"
          />
        )}

        <p className={s.groupTitle}>증빙 자료</p>
        <EvidenceChecklist kind={f.kind} checked={f.evidence} onChange={(evidence) => set({ evidence })} />
        <AttachmentPicker
          title="증빙 파일"
          emptyText="사진·영수증·정산서를 올려두면 표에서 바로 내려받을 수 있어요"
          saved={savedFiles}
          pending={pendingFiles}
          onPendingChange={setPendingFiles}
        />

        <TextAreaField
          label="메모"
          containerClassName={s.full}
          rows={2}
          value={f.memo}
          onChange={(e) => set({ memo: e.target.value })}
        />
      </div>
      {error && (
        <div style={{ marginTop: 12 }}>
          <ErrorBox error={error} />
        </div>
      )}
    </Dialog>
  );
}

const DESCRIPTION_PLACEHOLDER: Record<AccidentKind, string> = {
  loss: '분실 경위와 확인한 내용 (예: 고객 미수령 문의 → 배송조회 11/20 이후 멈춤, 대리점 확인 결과 분실)',
  damage: '파손·일부 분실 경위 (예: 외부 박스 모서리 찌그러짐, 본체 전면 패널 금 감)',
  fare: '어떤 운임이 어떻게 잘못 청구됐는지 (예: 11월 정산서에 같은 송장 2번 청구)',
};

function KindPicker({ value, onChange }: { value: AccidentKind; onChange: (kind: AccidentKind) => void }) {
  return (
    <div className={s.kindPicker} role="group" aria-label="사고 유형">
      {ACCIDENT_KINDS.map((kind) => (
        <button key={kind} type="button" className={s.kindOption} aria-pressed={value === kind} onClick={() => onChange(kind)}>
          {ACCIDENT_KIND_LABEL[kind]}
        </button>
      ))}
    </div>
  );
}

/** 분실·파손: 보내는 분 · 받는 분 · 상품 */
function ShipmentFields({ f, set }: { f: AccidentForm; set: SetAccidentForm }) {
  const addressDetailRef = useRef<HTMLInputElement>(null);
  const [postcodeError, setPostcodeError] = useState<Error | null>(null);

  // 돋보기를 누른 순간 바로 새 창을 열 수 있게 검색 스크립트를 미리 불러 둔다
  useEffect(() => {
    loadPostcode().catch(() => undefined);
  }, []);

  const handlePostcodeSelect = ({ zipCode, address }: { zipCode: string; address: string }) => {
    set({ zipCode, address });
    requestAnimationFrame(() => addressDetailRef.current?.focus());
  };

  return (
    <>
      <p className={s.groupTitle}>보내는 분</p>
      <TextField label="발송인 (회사명)" value={f.senderName} onChange={(e) => set({ senderName: e.target.value })} />
      <TextField
        label="담당자 연락처"
        inputMode="tel"
        containerClassName={s.wide2}
        placeholder="010-0000-0000"
        value={f.senderPhone}
        onChange={(e) => set({ senderPhone: e.target.value })}
      />

      <p className={s.groupTitle}>받는 분</p>
      <TextField label="수령인" value={f.recipient} onChange={(e) => set({ recipient: e.target.value })} />
      <TextField
        label="연락처"
        inputMode="tel"
        placeholder="010-0000-0000"
        value={f.recipientPhone}
        onChange={(e) => set({ recipientPhone: e.target.value })}
      />
      <TextField
        label="우편번호"
        inputMode="numeric"
        value={f.zipCode}
        onChange={(e) => set({ zipCode: onlyDigits(e.target.value, 6) })}
        trailing={
          <button
            type="button"
            className={s.iconButton}
            aria-label="우편번호 검색"
            onClick={() => {
              setPostcodeError(null);
              openPostcodePopup(handlePostcodeSelect).catch(setPostcodeError);
            }}
          >
            <Icon name="search" size={18} />
          </button>
        }
      />
      <TextField
        label="배송지"
        placeholder="우편번호 돋보기로 검색해주세요"
        containerClassName={s.full}
        value={f.address}
        onChange={(e) => set({ address: e.target.value })}
      />
      <TextField
        ref={addressDetailRef}
        label="상세 주소"
        placeholder="동·호수"
        containerClassName={s.addressDetail}
        value={f.addressDetail}
        onChange={(e) => set({ addressDetail: e.target.value })}
      />
      {postcodeError && (
        <div className={s.full}>
          <ErrorBox error={postcodeError} />
        </div>
      )}

      <p className={s.groupTitle}>상품</p>
      <ProductNameField value={f.productName} onChange={(productName) => set({ productName })} />
      <TextField
        label="수량"
        inputMode="numeric"
        value={money(f.quantity)}
        onChange={(e) => set({ quantity: onlyDigits(e.target.value, 6) })}
      />
      <TextField
        label="상품 가액 (원)"
        inputMode="numeric"
        containerClassName={s.wide2}
        value={money(f.itemValue)}
        onChange={(e) => set({ itemValue: onlyDigits(e.target.value, 12) })}
        hint="실제 판매 금액 또는 물품 가액"
      />
    </>
  );
}

/** 유형마다 준비하면 좋은 증빙. 준비한 것을 체크해둔다 */
function EvidenceChecklist({
  kind,
  checked,
  onChange,
}: {
  kind: AccidentKind;
  checked: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (name: string) =>
    onChange(checked.includes(name) ? checked.filter((v) => v !== name) : [...checked, name]);
  return (
    <div className={s.checklist}>
      {EVIDENCE_CHECKLIST[kind].map((name) => (
        <label key={name} className={s.checkItem}>
          <input type="checkbox" className={s.checkbox} checked={checked.includes(name)} onChange={() => toggle(name)} />
          {name}
        </label>
      ))}
    </div>
  );
}
