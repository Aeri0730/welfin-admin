import { useState } from 'react';
import type { OrderRequest } from '@/api/orderRequests';
import { useOrderRequests, useSetOrderConfirmed } from '@/api/queries';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { Card, EmptyState, ErrorBox, PageHeader, Skeleton } from '@/components/ui';
import { useProfile } from '@/features/auth/session';
import { OrderExcelDialog } from '@/features/orders/OrderExcelDialog';
import { OrderRequestDialog } from '@/features/orders/OrderRequestDialog';
import { OrderCardList, OrderTable } from '@/features/orders/OrderTable';
import * as s from '@/features/orders/orders.css';
import { downloadCsv } from '@/lib/csv';
import { formatDateLabel, formatNumber, today } from '@/lib/format';
import { matchesKeyword } from '@/lib/search';
import { SelectField, TextField } from '@/components/Field';
import * as p from './pages.css';

/** 엑셀 칸 (발주처에 보내는 형식. 신청자·메모는 내부용이라 넣지 않고, 송장번호는 항상 맨 오른쪽) */
const EXCEL_HEADER = ['고유번호', '수령자', '우편번호', '주소', '전화번호', '휴대폰', '배송메시지', '판매처상품명', '상품옵션', '가격', '수량', '송장번호'];

const toExcelRow = (o: OrderRequest) => [
  o.id,
  o.recipient,
  o.zipCode ?? '',
  o.address,
  o.phone ?? '',
  o.mobile ?? '',
  o.requestNote ?? '',
  o.productName,
  o.productOption ?? '',
  o.price ?? '',
  o.quantity,
  o.invoiceNo ?? '',
];

type SortOrder = 'asc' | 'desc';

/** 신청 날짜 → 같은 날이면 신청 시각 순 */
const byDate = (order: SortOrder) => (a: OrderRequest, b: OrderRequest) => {
  const diff = a.requestedOn.localeCompare(b.requestedOn) || a.createdAt.localeCompare(b.createdAt);
  return order === 'asc' ? diff : -diff;
};

/** 발주 신청 (기본은 오늘, 기간을 넓혀 볼 수 있음) */
export function OrderRequestsPage() {
  const date = today();
  const [from, setFrom] = useState(date);
  const [to, setTo] = useState(date);
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const isToday = from === date && to === date;
  const query = useOrderRequests(from, to);
  const [editing, setEditing] = useState<OrderRequest | 'new' | null>(null);
  const [keyword, setKeyword] = useState('');
  const [importing, setImporting] = useState(false);
  const profile = useProfile().data;
  const canConfirm = profile?.canConfirmOrders === true;
  /** 확인 권한이 없을 때 칩을 누르면 보여줄 이유 */
  const noConfirmReason =
    profile?.canConfirmOrders === null
      ? '발주 확인 칸이 아직 없어요. supabase/migrations/0028_order_confirm.sql 을 실행해주세요'
      : `발주 확인은 김다영·박애리만 할 수 있어요 (지금 로그인: ${profile?.name ?? '-'})`;

  const rows = [...(query.data ?? [])].sort(byDate(sortOrder));
  /** 표에 보이는 건 (합계·전체 확인·엑셀은 검색과 상관없이 기간 전체) */
  const visible = rows.filter((o) =>
    matchesKeyword(keyword, [
      o.id,
      o.recipient,
      o.address,
      o.zipCode,
      o.phone,
      o.mobile,
      o.productName,
      o.productOption,
      o.requestNote,
      o.memo,
      o.requester,
      o.invoiceNo,
    ]),
  );
  const totalQty = rows.reduce((sum, o) => sum + o.quantity, 0);
  const confirmedCount = rows.filter((o) => o.confirmedAt !== null).length;
  /** 아직 확인 안 한 건 (전체 확인·미확인 엑셀 대상) */
  const pendingRows = rows.filter((o) => o.confirmedAt === null);
  const pendingIds = pendingRows.map((o) => o.id);

  const toast = useToast();
  const confirmAll = useSetOrderConfirmed();
  const handleConfirmAll = () =>
    confirmAll.mutate(
      { ids: pendingIds, confirmed: true },
      {
        onSuccess: (count) => toast(`${count}건을 확인했어요`),
        onError: (error) => toast(error.message),
      },
    );

  const downloadOrders = (name: string, orders: OrderRequest[]) =>
    downloadCsv(`${name}_${isToday ? date : `${from}_${to}`}.csv`, EXCEL_HEADER, orders.map(toExcelRow));

  return (
    <div className={p.stack}>
      <PageHeader
        title="발주 신청"
        description="금일 2시까지 신청한 발주를 모아서 봐요. 줄을 누르면 고치거나 송장번호를 넣을 수 있어요"
        actions={
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}>
            <span className={s.todayLabel}>{formatDateLabel(date)}</span>
            <Button
              variant="weak"
              size="sm"
              title="아직 확인하지 않은 건만 받아요"
              onClick={() => downloadOrders('발주신청_미확인', pendingRows)}
              disabled={pendingRows.length === 0}
            >
              <Icon name="download" size={16} />
              미확인 엑셀
            </Button>
            <Button
              variant="weak"
              size="sm"
              title="확인한 건까지 이 기간의 발주를 모두 받아요"
              onClick={() => downloadOrders('발주신청_전체', rows)}
              disabled={rows.length === 0}
            >
              <Icon name="download" size={16} />
              전체 엑셀
            </Button>
            <Button variant="weak" size="sm" onClick={() => setImporting(true)}>
              <Icon name="upload" size={16} />
              엑셀로 신청
            </Button>
            <Button size="sm" onClick={() => setEditing('new')}>
              <Icon name="plus" size={16} />
              발주 요청하기
            </Button>
          </div>
        }
      />

      {query.error && <ErrorBox error={query.error} />}

      <Card>
        <div className={p.sectionHeader}>
          <h2 className={p.sectionTitle}>
            {isToday ? '금일 발주 신청' : `${formatDateLabel(from)} ~ ${formatDateLabel(to)} 발주 신청`} {rows.length}건{' '}
            <span className={p.muted}>
              수량 {formatNumber(totalQty)}개 · 확인 {confirmedCount}/{rows.length}
            </span>
          </h2>
          {canConfirm && pendingIds.length > 0 && (
            <Button variant="weak" size="sm" onClick={handleConfirmAll} loading={confirmAll.isPending}>
              <Icon name="check" size={16} />
              전체 확인 처리하기 ({pendingIds.length}건)
            </Button>
          )}
        </div>

        <div className={p.filterBar}>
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
            onChange={(e) => e.target.value && setTo(e.target.value)}
          />
          <SelectField label="정렬" value={sortOrder} onChange={(e) => setSortOrder(e.target.value as SortOrder)}>
            <option value="asc">날짜 오래된 순</option>
            <option value="desc">날짜 최신 순</option>
          </SelectField>
          <TextField
            label="검색"
            type="search"
            placeholder="수령자 · 주소 · 연락처 · 제품 · 송장번호 · 신청자"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            containerClassName={p.filterWide}
          />
        </div>

        {query.isLoading ? (
          <Skeleton height={200} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={isToday ? '오늘 신청한 발주가 없어요' : '이 기간에 신청한 발주가 없어요'}
            description="오른쪽 위 '발주 요청하기'로 신청해주세요"
          />
        ) : visible.length === 0 ? (
          <EmptyState title="검색 결과가 없어요" />
        ) : (
          <>
            <div className={s.wideOnly}>
              <OrderTable orders={visible} canConfirm={canConfirm} noConfirmReason={noConfirmReason} onSelect={setEditing} />
            </div>
            <div className={s.narrowOnly}>
              <OrderCardList orders={visible} canConfirm={canConfirm} noConfirmReason={noConfirmReason} onSelect={setEditing} />
            </div>
          </>
        )}
      </Card>

      {importing && <OrderExcelDialog date={date} onClose={() => setImporting(false)} />}
      {editing && <OrderRequestDialog item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
