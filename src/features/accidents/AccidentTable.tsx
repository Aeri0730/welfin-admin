import type { Accident } from '@/api/accidents';
import type { Attachment } from '@/api/attachments';
import { Badge } from '@/components/ui';
import { AttachmentLinks } from '@/features/attachments/AttachmentLinks';
import { cx } from '@/lib/cx';
import { formatDateLabel, formatNumber } from '@/lib/format';
import * as p from '@/pages/pages.css';
import {
  ACCIDENT_KIND_LABEL,
  ACCIDENT_KIND_TONE,
  ACCIDENT_STATUS_LABEL,
  ACCIDENT_STATUS_TONE,
  fareDiff,
} from './kinds';
import * as s from './accidents.css';

interface AccidentListProps {
  accidents: Accident[];
  filesOf: (id: number) => Attachment[];
  onSelect: (accident: Accident) => void;
}

const won = (value: number | null) => (value === null ? '-' : `${formatNumber(value)}원`);

/** 유형마다 다른 '대상' 한 줄: 분실·파손은 상품, 운임은 운임 사고 유형 */
function targetOf(a: Accident) {
  if (a.kind === 'fare') {
    const diff = fareDiff(a);
    return {
      main: a.fareIssue ?? '운임 사고',
      sub: diff === null ? null : `청구 ${formatNumber(a.billedFare ?? 0)} · 정상 ${formatNumber(a.normalFare ?? 0)} · 차액 ${formatNumber(diff)}`,
    };
  }
  return {
    main: [a.productName, a.quantity !== null && `× ${formatNumber(a.quantity)}`].filter(Boolean).join(' ') || '-',
    sub: a.itemValue === null ? null : `가액 ${formatNumber(a.itemValue)}원`,
  };
}

function KindBadge({ accident }: { accident: Accident }) {
  return <Badge tone={ACCIDENT_KIND_TONE[accident.kind]}>{ACCIDENT_KIND_LABEL[accident.kind]}</Badge>;
}

function StatusBadge({ accident }: { accident: Accident }) {
  return <Badge tone={ACCIDENT_STATUS_TONE[accident.status]}>{ACCIDENT_STATUS_LABEL[accident.status]}</Badge>;
}

/** 넓은 화면 표. 가로 스크롤 없이 관련 있는 칸끼리 한 칸에 두 줄로 묶는다 */
export function AccidentTable({ accidents, filesOf, onSelect }: AccidentListProps) {
  return (
    <table className={cx(p.table, s.table)}>
      <colgroup>
        <col className={s.col.kind} />
        <col className={s.col.status} />
        <col className={s.col.invoice} />
        <col className={s.col.recipient} />
        <col />
        <col />
        <col className={s.col.amount} />
        <col className={s.col.files} />
      </colgroup>
      <thead>
        <tr>
          <th className={s.th}>유형 · 접수일</th>
          <th className={s.th}>처리 상태</th>
          <th className={s.th}>운송장 · 발송일</th>
          <th className={s.th}>수령인</th>
          <th className={s.th}>상품 · 운임</th>
          <th className={s.th}>사고 내용</th>
          <th className={cx(s.th, p.num)}>사고 · 보상 금액</th>
          <th className={s.th}>증빙</th>
        </tr>
      </thead>
      <tbody>
        {accidents.map((a) => {
          const target = targetOf(a);
          return (
            <tr key={a.id} className={s.clickRow} onClick={() => onSelect(a)}>
              <td className={s.td}>
                <KindBadge accident={a} />
                <span className={s.sub}>{formatDateLabel(a.reportedOn)}</span>
              </td>
              <td className={s.td}>
                <StatusBadge accident={a} />
                {a.compensatedOn && <span className={s.sub}>{formatDateLabel(a.compensatedOn)}</span>}
              </td>
              <td className={s.td}>
                {a.invoiceNo ?? '-'}
                <span className={s.sub}>
                  {[a.carrier, a.shippedOn && formatDateLabel(a.shippedOn)].filter(Boolean).join(' · ')}
                </span>
                {a.orderNo && <span className={s.sub}>주문 {a.orderNo}</span>}
              </td>
              <td className={s.td}>
                {a.recipient ? <span className={p.strong}>{a.recipient}</span> : '-'}
                {a.recipientPhone && <span className={s.sub}>{a.recipientPhone}</span>}
              </td>
              <td className={s.td}>
                {target.main}
                {target.sub && <span className={s.sub}>{target.sub}</span>}
              </td>
              <td className={s.td}>
                <span className={s.clamp} title={a.description ?? undefined}>
                  {a.description ?? '-'}
                </span>
                {a.memo && <span className={s.sub}>메모 {a.memo}</span>}
              </td>
              <td className={cx(s.td, p.num)}>
                <span className={p.strong}>{won(a.claimAmount)}</span>
                {a.compensationAmount !== null && <span className={s.sub}>보상 {won(a.compensationAmount)}</span>}
              </td>
              <td className={s.td}>
                {a.evidence.length > 0 && <span className={s.sub}>{a.evidence.join(' · ')}</span>}
                <AttachmentLinks files={filesOf(a.id)} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** 좁은 화면 목록 */
export function AccidentCardList({ accidents, filesOf, onSelect }: AccidentListProps) {
  return (
    <ul>
      {accidents.map((a) => {
        const target = targetOf(a);
        const files = filesOf(a.id);
        return (
          <li key={a.id} className={cx(p.listItem, s.clickRow)} onClick={() => onSelect(a)}>
            <div className={p.listMain}>
              <p className={p.listTitle}>
                <KindBadge accident={a} /> {a.invoiceNo ?? '송장 없음'}
              </p>
              <p className={p.listMeta}>
                {[formatDateLabel(a.reportedOn), a.carrier, a.recipient].filter(Boolean).join(' · ')}
              </p>
              <p className={p.listMeta}>{[target.main, target.sub].filter(Boolean).join(' · ')}</p>
              {a.description && <p className={p.listMeta}>{a.description}</p>}
              {files.length > 0 && <AttachmentLinks files={files} />}
            </div>
            <div className={cx(p.listRight, s.cardRight)}>
              <StatusBadge accident={a} />
              {won(a.claimAmount)}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
