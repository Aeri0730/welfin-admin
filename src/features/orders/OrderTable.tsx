import type { OrderRequest } from '@/api/orderRequests';
import { cx } from '@/lib/cx';
import { formatDateLabel, formatNumber } from '@/lib/format';
import * as p from '@/pages/pages.css';
import { ConfirmChip } from './ConfirmChip';
import * as s from './orders.css';

/** 고유번호 앞 8자리만 (전체는 엑셀·마우스 올리면) */
const shortId = (id: string) => id.slice(0, 8).toUpperCase();
const dash = (value: string | null) => value || '-';

interface OrderListProps {
  orders: OrderRequest[];
  canConfirm: boolean;
  /** 확인 권한이 없을 때 칩을 누르면 보여줄 이유 */
  noConfirmReason: string;
  onSelect: (order: OrderRequest) => void;
}

/** 넓은 화면 표. 가로 스크롤 없이 다 보이게 관련 있는 칸끼리 한 칸에 두 줄로 묶는다 */
export function OrderTable({ orders, canConfirm, noConfirmReason, onSelect }: OrderListProps) {
  return (
    <table className={cx(p.table, s.orderTable)}>
      <colgroup>
        <col className={s.col.confirm} />
        <col className={s.col.date} />
        <col className={s.col.recipient} />
        <col />
        <col />
        <col className={s.col.quantity} />
        <col className={s.col.note} />
        <col className={s.col.note} />
        <col className={s.col.invoice} />
      </colgroup>
      <thead>
        <tr>
          <th className={s.th}>확인</th>
          <th className={s.th}>날짜 · 신청자</th>
          <th className={s.th}>수령자 · 연락처</th>
          <th className={s.th}>주소</th>
          <th className={s.th}>판매처상품명 · 옵션</th>
          <th className={cx(s.th, p.num)}>수량 · 가격</th>
          <th className={s.th}>배송메시지</th>
          <th className={s.th}>메모</th>
          <th className={s.th}>송장번호</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o.id} className={s.clickRow} onClick={() => onSelect(o)}>
            <td className={s.td}>
              <ConfirmChip order={o} canConfirm={canConfirm} noConfirmReason={noConfirmReason} />
            </td>
            <td className={s.td} title={o.id}>
              {formatDateLabel(o.requestedOn)}
              {o.requester && <span className={s.sub}>{o.requester}</span>}
              <span className={cx(s.sub, s.code)}>{shortId(o.id)}</span>
            </td>
            <td className={s.td}>
              <span className={p.strong}>{o.recipient}</span>
              {o.mobile && <span className={s.sub}>{o.mobile}</span>}
              {o.phone && <span className={s.sub}>{o.phone}</span>}
            </td>
            <td className={s.td}>
              {o.address}
              {o.zipCode && <span className={s.sub}>{o.zipCode}</span>}
            </td>
            <td className={s.td}>
              {o.productName}
              {o.productOption && <span className={s.sub}>{o.productOption}</span>}
            </td>
            <td className={cx(s.td, p.num)}>
              <span className={p.strong}>{formatNumber(o.quantity)}</span>
              {o.price !== null && <span className={s.sub}>{formatNumber(o.price)}</span>}
            </td>
            <td className={s.td}>{dash(o.requestNote)}</td>
            <td className={s.td}>{dash(o.memo)}</td>
            <td className={s.td}>{dash(o.invoiceNo)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 좁은 화면 목록 */
export function OrderCardList({ orders, canConfirm, noConfirmReason, onSelect }: OrderListProps) {
  return (
    <ul>
      {orders.map((o) => (
        <li key={o.id} className={cx(p.listItem, s.clickRow)} onClick={() => onSelect(o)}>
          <div className={p.listMain}>
            <p className={p.listTitle}>
              {o.recipient} <span className={s.code}>{shortId(o.id)}</span>
            </p>
            <p className={p.listMeta}>{formatDateLabel(o.requestedOn)}</p>
            <p className={p.listMeta}>
              {o.productName}
              {o.productOption && ` · ${o.productOption}`}
              {o.price !== null && ` · ${formatNumber(o.price)}원`}
            </p>
            <p className={p.listMeta}>{[o.zipCode && `(${o.zipCode})`, o.address].filter(Boolean).join(' ')}</p>
            <p className={p.listMeta}>
              {[o.mobile, o.phone, o.requester && `신청 ${o.requester}`].filter(Boolean).join(' · ')}
            </p>
            {o.requestNote && <p className={p.listMeta}>배송메시지 {o.requestNote}</p>}
            {o.memo && <p className={p.listMeta}>메모 {o.memo}</p>}
            {o.invoiceNo && <p className={p.listMeta}>송장 {o.invoiceNo}</p>}
          </div>
          <div className={cx(p.listRight, s.cardRight)}>
            <ConfirmChip order={o} canConfirm={canConfirm} noConfirmReason={noConfirmReason} />
            {formatNumber(o.quantity)}개
          </div>
        </li>
      ))}
    </ul>
  );
}
