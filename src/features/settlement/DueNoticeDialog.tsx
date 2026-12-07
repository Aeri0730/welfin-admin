import { useEffect, useRef, useState } from 'react';
import { settlementRemaining, type Settlement, type SettlementKind } from '@/api/types';
import { DailyNoticeDialog, isNoticeHiddenToday } from '@/components/DailyNoticeDialog';
import { Badge } from '@/components/ui';
import { formatNumber, today } from '@/lib/format';
import { dueNoticeGroups, dueNoticeLabel } from './dueNotice';
import * as s from './DueNoticeDialog.css';

const hiddenKey = (kind: SettlementKind) => `welfin.settlement.${kind}.dueNoticeHiddenOn`;

const TITLE: Record<SettlementKind, string> = {
  receivable: '입금 받을 날이 다가와요',
  consign: '거래처 입금일이 다가와요',
};

/** 정산 화면에 처음 들어왔을 때: 입금일 3일 전 · 1일 전 · 당일인 건 알림 */
export function DueNoticeDialog({ kind, items }: { kind: SettlementKind; items: Settlement[] | undefined }) {
  const [open, setOpen] = useState(false);
  const groups = items ? dueNoticeGroups(items, today()) : [];

  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current || !items) return;
    initialized.current = true;
    if (groups.length > 0 && !isNoticeHiddenToday(hiddenKey(kind))) setOpen(true);
  }, [items, groups.length, kind]);

  return (
    <DailyNoticeDialog open={open} storageKey={hiddenKey(kind)} title={TITLE[kind]} onClose={() => setOpen(false)}>
      <div className={s.groups}>
        {groups.map((group) => (
          <section key={group.day}>
            <p className={s.groupTitle}>
              <Badge tone={group.day === 0 ? 'red' : 'orange'}>{dueNoticeLabel(group.day)}</Badge> {group.items.length}건
            </p>
            <ul className={s.list}>
              {group.items.map((item) => (
                <li key={item.id} className={s.row}>
                  <span className={s.name}>
                    {item.seller} · {item.productText}
                  </span>
                  <span className={s.amount}>{formatNumber(settlementRemaining(item))}원</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </DailyNoticeDialog>
  );
}
