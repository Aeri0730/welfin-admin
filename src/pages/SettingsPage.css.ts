import { style } from '@vanilla-extract/css';
import { vars } from '@/styles/theme.css';

export const form = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  paddingBottom: 20,
  marginBottom: 8,
  borderBottom: `1px solid ${vars.color.grey100}`,
});

export const formGrid = style({
  display: 'grid',
  gap: 16,
});

/** 회수 내역이 있어 누를 수 있는 제품. 버튼 왼쪽의 빈 곳까지 눌린다 */
export const productLink = style({
  flex: 1,
  margin: '-8px',
  padding: 8,
  borderRadius: vars.radius.sm,
  selectors: { '&:hover': { background: vars.color.grey50 } },
});

/** 제품 목록 위: 매입처 | 검색 */
export const productFilters = style({
  display: 'grid',
  gap: 12,
  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
});
