import { style } from '@vanilla-extract/css';

/** 필터 칸들 아래 한 줄 전체 */
export const row = style({ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 8 });
