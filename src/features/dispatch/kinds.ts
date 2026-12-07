import type { Dispatch } from '@/api/types';

/** 처음부터 보기에 있는 배차 종류. 이 밖의 종류는 직접 입력하면 다음부터 보기에 뜬다 */
export const DEFAULT_DISPATCH_KINDS = ['불량 제품 반품', '매입 제품 입고'];

/** 기본 종류 + 이미 쓰인 종류 (중복 없이, 기본 종류가 앞) */
export function dispatchKindsOf(dispatches: Dispatch[]): string[] {
  const used = dispatches.map((d) => d.kind).filter((kind): kind is string => Boolean(kind));
  const extra = [...new Set(used)].filter((kind) => !DEFAULT_DISPATCH_KINDS.includes(kind)).sort((a, b) => a.localeCompare(b, 'ko'));
  return [...DEFAULT_DISPATCH_KINDS, ...extra];
}

export type DispatchSort = 'date' | 'kind';

export const DISPATCH_SORT_LABEL: Record<DispatchSort, string> = { date: '날짜순', kind: '종류순' };

/** 종류순: 보기 순서대로 묶고 종류 없는 건은 맨 뒤. 같은 종류 안에서는 원래(날짜) 순서 유지 */
export function sortDispatches(rows: Dispatch[], sort: DispatchSort, kinds: string[]): Dispatch[] {
  if (sort === 'date') return rows;
  const rank = (d: Dispatch) => (d.kind ? kinds.indexOf(d.kind) : kinds.length);
  return [...rows].sort((a, b) => rank(a) - rank(b));
}
