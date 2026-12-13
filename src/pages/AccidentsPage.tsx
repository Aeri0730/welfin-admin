import { useState } from 'react';
import type { Accident } from '@/api/accidents';
import { useAccidents } from '@/api/queries';
import { Button } from '@/components/Button';
import { DropdownField, TextField } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { Card, EmptyState, ErrorBox, PageHeader, Skeleton } from '@/components/ui';
import { AccidentDialog } from '@/features/accidents/AccidentDialog';
import { AccidentCardList, AccidentTable } from '@/features/accidents/AccidentTable';
import {
  ACCIDENT_KIND_LABEL,
  ACCIDENT_KINDS,
  ACCIDENT_SORT_LABEL,
  ACCIDENT_STATUS_LABEL,
  fareDiff,
  sortAccidents,
  type AccidentSort,
} from '@/features/accidents/kinds';
import * as s from '@/features/accidents/accidents.css';
import { useAttachmentMap } from '@/features/attachments/useAttachmentMap';
import { downloadCsv } from '@/lib/csv';
import { formatNumber, today } from '@/lib/format';
import { matchesKeyword } from '@/lib/search';
import * as p from './pages.css';

const SORT_OPTIONS = (Object.keys(ACCIDENT_SORT_LABEL) as AccidentSort[]).map((key) => ({
  value: key,
  label: ACCIDENT_SORT_LABEL[key],
}));

/** 관리표 칸 (사고 유형마다 쓰는 칸이 달라서 안 쓰는 칸은 비어 있다) */
const EXCEL_HEADER = [
  '접수일', '사고 유형', '처리 상태', '택배사', '운송장 번호', '주문번호', '발송일',
  '발송인', '발송인 연락처', '수령인', '수령인 연락처', '우편번호', '배송지',
  '상품명', '수량', '상품 가액', '배송 이력', '청구 운임', '정상 운임', '차액', '운임 사고 유형',
  '사고 내용', '사고 금액', '보상 금액', '보상일', '보상 계좌', '증빙 자료', '메모',
];

const toExcelRow = (a: Accident) => [
  a.reportedOn, ACCIDENT_KIND_LABEL[a.kind], ACCIDENT_STATUS_LABEL[a.status], a.carrier, a.invoiceNo ?? '', a.orderNo ?? '', a.shippedOn ?? '',
  a.senderName ?? '', a.senderPhone ?? '', a.recipient ?? '', a.recipientPhone ?? '', a.zipCode ?? '', a.address ?? '',
  a.productName ?? '', a.quantity ?? '', a.itemValue ?? '', a.lastTracking ?? '', a.billedFare ?? '', a.normalFare ?? '', fareDiff(a) ?? '', a.fareIssue ?? '',
  a.description ?? '', a.claimAmount ?? '', a.compensationAmount ?? '', a.compensatedOn ?? '', a.refundAccount ?? '', a.evidence.join(', '), a.memo ?? '',
];

/** 택배 사고접수 (분실 · 파손 · 운임) 전부를 한 표에 */
export function AccidentsPage() {
  const query = useAccidents();
  const files = useAttachmentMap('accident');
  const [sort, setSort] = useState<AccidentSort>('kind');
  const [keyword, setKeyword] = useState('');
  const [editing, setEditing] = useState<Accident | 'new' | null>(null);

  const all = query.data ?? [];
  const rows = sortAccidents(
    all.filter((a) =>
      matchesKeyword(keyword, [
        a.invoiceNo, a.orderNo, a.recipient, a.recipientPhone, a.address, a.productName,
        a.fareIssue, a.description, a.memo, a.carrier, ACCIDENT_KIND_LABEL[a.kind],
      ]),
    ),
    sort,
  );

  const countOf = (kind: Accident['kind']) => all.filter((a) => a.kind === kind).length;
  const claimSum = all.reduce((sum, a) => sum + (a.claimAmount ?? 0), 0);
  const compensatedSum = all.reduce((sum, a) => sum + (a.compensationAmount ?? 0), 0);
  const openCount = all.filter((a) => a.status !== 'compensated').length;

  return (
    <div className={p.stack}>
      <PageHeader
        title="사고접수"
        description="택배 분실 · 파손 · 운임 사고를 한 곳에서 관리해요. 줄을 누르면 고치거나 증빙을 올릴 수 있어요"
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            <Button
              variant="weak"
              size="sm"
              onClick={() => downloadCsv(`사고접수_${today()}.csv`, EXCEL_HEADER, rows.map(toExcelRow))}
              disabled={rows.length === 0}
            >
              <Icon name="download" size={16} />
              엑셀
            </Button>
            <Button size="sm" onClick={() => setEditing('new')}>
              <Icon name="plus" size={16} />
              사고 접수하기
            </Button>
          </div>
        }
      />

      {query.error && <ErrorBox error={query.error} />}
      {files.error && <ErrorBox error={files.error} />}

      <div className={p.cardGrid}>
        <Card>
          <p className={p.statLabel}>처리 중 (접수 · 심사)</p>
          <p className={p.statValue}>
            {openCount}
            <span className={p.statUnit}>건</span>
          </p>
          <p className={p.muted}>{ACCIDENT_KINDS.map((kind) => `${ACCIDENT_KIND_LABEL[kind]} ${countOf(kind)}`).join(' · ')}</p>
        </Card>
        <Card>
          <p className={p.statLabel}>사고 금액 합계 (보상 요청)</p>
          <p className={p.statValue}>
            {formatNumber(claimSum)}
            <span className={p.statUnit}>원</span>
          </p>
        </Card>
        <Card>
          <p className={p.statLabel}>보상 금액 합계</p>
          <p className={p.statValue}>
            {formatNumber(compensatedSum)}
            <span className={p.statUnit}>원</span>
          </p>
        </Card>
      </div>

      <Card>
        <div className={p.filterBar}>
          <DropdownField
            label="정렬"
            value={sort}
            options={SORT_OPTIONS}
            onChange={(value) => setSort(value as AccidentSort)}
          />
          <TextField
            label="검색"
            type="search"
            placeholder="운송장 · 주문번호 · 수령인 · 상품 · 사고 내용"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            containerClassName={p.filterWide}
          />
        </div>

        {query.isLoading ? (
          <Skeleton height={200} />
        ) : all.length === 0 ? (
          <EmptyState title="접수한 사고가 없어요" description="오른쪽 위 '사고 접수하기'로 넣어주세요" />
        ) : rows.length === 0 ? (
          <EmptyState title="검색 결과가 없어요" />
        ) : (
          <>
            <div className={s.wideOnly}>
              <AccidentTable accidents={rows} filesOf={files.filesOf} onSelect={setEditing} />
            </div>
            <div className={s.narrowOnly}>
              <AccidentCardList accidents={rows} filesOf={files.filesOf} onSelect={setEditing} />
            </div>
          </>
        )}
      </Card>

      {editing && (
        <AccidentDialog
          key={editing === 'new' ? 'new' : editing.id}
          item={editing === 'new' ? null : editing}
          savedFiles={editing === 'new' ? [] : files.filesOf(editing.id)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
