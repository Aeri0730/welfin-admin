import type { Settlement } from '@/api/types';
import { addDays, toDateString } from '@/lib/format';

/** 입금예정일 기간 (YYYY-MM-DD). 빈 글자면 그쪽은 제한이 없다 */
export interface DuePeriod {
  from: string;
  to: string;
}

/** 입금예정일이 기간 안인 건만 예정일이 빠른 순으로. 기간이 비어 있으면 일정 미정 건까지 원래 순서 그대로 */
export function settlementsInDuePeriod(items: Settlement[], { from, to }: DuePeriod): Settlement[] {
  if (!from && !to) return items;
  const isInPeriod = (dueOn: string) => (!from || from <= dueOn) && (!to || dueOn <= to);
  return items
    .flatMap((item) => (item.dueOn !== null && isInPeriod(item.dueOn) ? [{ item, dueOn: item.dueOn }] : []))
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
    .map(({ item }) => item);
}

/** 몇 달 뒤 같은 날. 그달에 없는 날이면 말일 (1/31 → 2/28) */
function monthsAfter(dateString: string, months: number): string {
  const [year, month, day] = dateString.split('-').map(Number);
  const lastDay = new Date(year, month + months, 0).getDate();
  return toDateString(new Date(year, month - 1 + months, Math.min(day, lastDay)));
}

/** 기간 빠른 선택 버튼. 예정일이라 오늘부터 앞으로의 기간이고 '전체'는 기간을 비운다 */
export const DUE_PERIOD_PRESETS: { label: string; periodOf: (todayString: string) => DuePeriod }[] = [
  { label: '전체', periodOf: () => ({ from: '', to: '' }) },
  { label: '일주일', periodOf: (from) => ({ from, to: addDays(from, 6) }) },
  { label: '한 달', periodOf: (from) => ({ from, to: monthsAfter(from, 1) }) },
  { label: '세 달', periodOf: (from) => ({ from, to: monthsAfter(from, 3) }) },
];
