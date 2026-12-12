import { style } from '@vanilla-extract/css';

/** 고르기/직접 입력 칸 + 오른쪽 전환 버튼 (모달 한 줄 전체) */
export const row = style({ gridColumn: '1 / -1', display: 'flex', alignItems: 'flex-start', gap: 8 });
export const grow = style({ flex: 1, minWidth: 0 });
/** 라벨 높이만큼 내려서 입력칸과 나란히 */
export const toggle = style({ marginTop: 26, height: 48, flexShrink: 0, whiteSpace: 'nowrap' });
