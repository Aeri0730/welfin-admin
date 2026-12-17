import type { Dispatch } from '@/api/types';
import type { BadgeTone } from '@/components/ui';

/** 처음부터 보기에 있는 배차 종류. 이 밖의 종류는 직접 입력하면 다음부터 보기에 뜬다 */
export const DEFAULT_DISPATCH_KINDS = ['불량 제품 반품', '매입 제품 입고'];

/** 기본 종류 + 이미 쓰인 종류 (중복 없이). 기본 종류가 앞이고 나머지는 처음 등록된 순서 */
export function dispatchKindsOf(dispatches: Dispatch[]): string[] {
  const used = [...dispatches].sort((a, b) => a.id - b.id).flatMap((d) => (d.kind ? [d.kind] : []));
  return [...new Set([...DEFAULT_DISPATCH_KINDS, ...used])];
}

/** 종류가 생긴 순서대로 1번째, 2번째 … 색. 다 쓰면 처음부터 다시 */
const KIND_TONES: BadgeTone[] = ['blue', 'orange', 'green', 'purple', 'pink', 'red', 'grey'];

/** kinds: 전체 배차에서 뽑은 종류 목록 (dispatchKindsOf). 걸러진 목록을 넘기면 색이 바뀐다 */
export const dispatchKindTone = (kind: string, kinds: string[]): BadgeTone => KIND_TONES[kinds.indexOf(kind) % KIND_TONES.length];

export type DispatchSort = 'date' | 'kind';

export const DISPATCH_SORT_LABEL: Record<DispatchSort, string> = { date: '날짜순', kind: '종류순' };

/** 종류순: 보기 순서대로 묶고 종류 없는 건은 맨 뒤. 같은 종류 안에서는 원래(날짜) 순서 유지 */
export function sortDispatches(rows: Dispatch[], sort: DispatchSort, kinds: string[]): Dispatch[] {
  if (sort === 'date') return rows;
  const rank = (d: Dispatch) => (d.kind ? kinds.indexOf(d.kind) : kinds.length);
  return [...rows].sort((a, b) => rank(a) - rank(b));
}
