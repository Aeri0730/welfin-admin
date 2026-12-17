import type { ReturnKind } from '@/api/types';

/** 회수 사유 코드 → 이름. DB 에는 코드만 저장하니 이름은 여기서 바꾸면 된다 (코드는 바꾸거나 재사용하지 말 것) */
export const RETURN_REASON_LABEL = {
  A1: '작동불량',
  A2: '단순변심',
  A3: '파손배송',
  A4: '오염·이격',
  A5: '디스플레이 들뜸',
  A6: '오배송·지연',
  A7: '기타',
} as const;

export type ReturnReasonCode = keyof typeof RETURN_REASON_LABEL;

export const RETURN_REASON_CODES = Object.keys(RETURN_REASON_LABEL) as ReturnReasonCode[];

/** 구분마다 고를 수 있는 사유. 협찬은 사유가 없다 */
export const REASONS_BY_KIND: Record<ReturnKind, ReturnReasonCode[]> = {
  return: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'],
  exchange: ['A5', 'A4', 'A1', 'A3'],
  sponsored: [],
};

const isReasonCode = (value: string): value is ReturnReasonCode => value in RETURN_REASON_LABEL;

/** 글로 적은 사유에서 코드를 찾는 규칙. 위에서부터 먼저 맞는 것 */
const REASON_PATTERNS: [RegExp, ReturnReasonCode][] = [
  [/들뜸/, 'A5'],
  [/오염|이격/, 'A4'],
  [/파손|깨짐/, 'A3'],
  [/오배송|오출고|지연/, 'A6'],
  [/변심/, 'A2'],
  [/작동|동작|고장/, 'A1'],
  [/^기타/, 'A7'],
];

/** 글로 적은 사유 → 코드. 'A1' 처럼 코드를 적어도 된다. 알 수 없으면 null */
export function reasonCodeFromText(text: string | null): ReturnReasonCode | null {
  if (!text) return null;
  const written = text.trim().toUpperCase();
  if (isReasonCode(written)) return written;
  return REASON_PATTERNS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

interface ReasonFields {
  reasonCode: string | null;
  reason: string | null;
}

/** 저장된 코드. 코드가 생기기 전 건은 적어둔 글로 분류한다 */
export function reasonCodeOf({ reasonCode, reason }: ReasonFields): ReturnReasonCode | null {
  if (reasonCode && isReasonCode(reasonCode)) return reasonCode;
  return reasonCodeFromText(reason);
}

/** 목록·엑셀에 보일 사유. 코드가 저장된 건은 코드 이름, 아니면 적어둔 글 그대로 */
export function reasonText({ reasonCode, reason }: ReasonFields): string {
  return reasonCode && isReasonCode(reasonCode) ? RETURN_REASON_LABEL[reasonCode] : (reason ?? '');
}
