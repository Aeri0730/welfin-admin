import type { Settlement } from '@/api/types';
import { addDays, toDateString } from '@/lib/format';

/** 입금 완료일 기간 (YYYY-MM-DD). 빈 글자면 그쪽은 제한이 없다 */
export interface PaidPeriod {
  from: string;
  to: string;
}

/** 입금 완료일이 기간 안인 건만 최근 완료 순으로. 기간이 비어 있으면 완료 전 건까지 원래 순서 그대로 */
export function settlementsInPaidPeriod(items: Settlement[], { from, to }: PaidPeriod): Settlement[] {
  if (!from && !to) return items;
  const isInPeriod = (paidOn: string) => (!from || from <= paidOn) && (!to || paidOn <= to);
  return items
    .flatMap((item) => (item.paidOn !== null && isInPeriod(item.paidOn) ? [{ item, paidOn: item.paidOn }] : []))
    .sort((a, b) => b.paidOn.localeCompare(a.paidOn))
    .map(({ item }) => item);
}

/** 몇 달 전 같은 날. 그달에 없는 날이면 말일 (3/31 → 2/28) */
function monthsBefore(dateString: string, months: number): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const lastDay = new Date(year, month - months, 0).getDate();
  return toDateString(new Date(year, month - 1 - months, Math.min(day, lastDay)));
}

/** 기간 빠른 선택 버튼. 오늘까지의 기간이고 '전체'는 기간을 비운다 */
export const PAID_PERIOD_PRESETS: { label: string; periodOf: (todayString: string) => PaidPeriod }[] = [
  { label: '전체', periodOf: () => ({ from: '', to: '' }) },
  { label: '일주일', periodOf: (to) => ({ from: addDays(to, -6), to }) },
  { label: '한 달', periodOf: (to) => ({ from: monthsBefore(to, 1), to }) },
  { label: '세 달', periodOf: (to) => ({ from: monthsBefore(to, 3), to }) },
];
