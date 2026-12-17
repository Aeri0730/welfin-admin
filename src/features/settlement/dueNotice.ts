import { settlementIsPaid, settlementRemaining, type Settlement } from '@/api/types';
import { daysSince } from '@/lib/format';

/** 입금일 며칠 전에 알릴지 (당일 · 1일 전 · 3일 전) */
export const DUE_NOTICE_DAYS = [0, 1, 3] as const;
export type DueNoticeDay = (typeof DUE_NOTICE_DAYS)[number];

export const dueNoticeLabel = (day: DueNoticeDay) => (day === 0 ? '오늘' : `${day}일 전`);

/** 완료 처리 전이고 잔금이 남았고 입금일까지 정확히 0 · 1 · 3일 남은 건을 날짜별로 묶는다 */
export function dueNoticeGroups(items: Settlement[], todayString: string) {
  return DUE_NOTICE_DAYS.map((day) => ({
    day,
    items: items.filter(
      (item) => item.dueOn !== null &&
        !settlementIsPaid(item) &&
        settlementRemaining(item) > 0 &&
        -daysSince(item.dueOn, todayString) === day,
    ),
  })).filter((group) => group.items.length > 0);
}
