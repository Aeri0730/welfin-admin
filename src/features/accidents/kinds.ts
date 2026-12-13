import type { Accident, AccidentKind, AccidentStatus } from '@/api/accidents';
import type { BadgeTone } from '@/components/ui';

/** 유형순 정렬도 이 순서를 따른다 */
export const ACCIDENT_KINDS: AccidentKind[] = ['loss', 'damage', 'fare'];

export const ACCIDENT_KIND_LABEL: Record<AccidentKind, string> = {
  loss: '분실',
  damage: '파손·일부 분실',
  fare: '운임',
};

export const ACCIDENT_KIND_TONE: Record<AccidentKind, BadgeTone> = {
  loss: 'red',
  damage: 'orange',
  fare: 'purple',
};

/** 처리 순서 (상태순 정렬도 이 순서) */
export const ACCIDENT_STATUSES: AccidentStatus[] = ['received', 'reviewing', 'compensated'];

export const ACCIDENT_STATUS_LABEL: Record<AccidentStatus, string> = {
  received: '접수',
  reviewing: '심사',
  compensated: '보상 완료',
};

export const ACCIDENT_STATUS_TONE: Record<AccidentStatus, BadgeTone> = {
  received: 'grey',
  reviewing: 'blue',
  compensated: 'green',
};

/** 유형마다 준비하면 좋은 증빙 (모달 체크리스트) */
export const EVIDENCE_CHECKLIST: Record<AccidentKind, string[]> = {
  loss: ['주문 내역', '판매 증빙'],
  damage: ['운송장 사진', '외부 박스 훼손 사진', '개봉 후 내부 사진', '파손 부위 사진', '구매·판매 영수증', '통장 사본'],
  fare: ['운임 청구 내역', '정산서'],
};

export const CARRIERS = ['CJ대한통운', '롯데택배', '한진택배', '우체국택배', '로젠택배'];

export const FARE_ISSUES = ['중복 청구', '오청구', '미집하'];

/** 발송인 기본값 */
export const DEFAULT_SENDER = '웰핀';

/** 운임 사고의 차액 (과다 청구 · 오청구 금액) */
export function fareDiff(a: Pick<Accident, 'billedFare' | 'normalFare'>): number | null {
  if (a.billedFare === null || a.normalFare === null) return null;
  return a.billedFare - a.normalFare;
}

export type AccidentSort = 'kind' | 'latest' | 'oldest' | 'status' | 'amount';

export const ACCIDENT_SORT_LABEL: Record<AccidentSort, string> = {
  kind: '유형순',
  latest: '접수일 최신순',
  oldest: '접수일 오래된순',
  status: '처리 상태순',
  amount: '사고 금액 큰 순',
};

const byLatest = (a: Accident, b: Accident) => b.reportedOn.localeCompare(a.reportedOn) || b.id - a.id;

const COMPARE: Record<AccidentSort, (a: Accident, b: Accident) => number> = {
  kind: (a, b) => ACCIDENT_KINDS.indexOf(a.kind) - ACCIDENT_KINDS.indexOf(b.kind) || byLatest(a, b),
  latest: byLatest,
  oldest: (a, b) => -byLatest(a, b),
  status: (a, b) => ACCIDENT_STATUSES.indexOf(a.status) - ACCIDENT_STATUSES.indexOf(b.status) || byLatest(a, b),
  amount: (a, b) => (b.claimAmount ?? 0) - (a.claimAmount ?? 0) || byLatest(a, b),
};

/** 정렬한 새 목록 (같은 유형·상태 안에서는 최근 접수부터) */
export function sortAccidents(list: Accident[], sort: AccidentSort): Accident[] {
  return [...list].sort(COMPARE[sort]);
}
