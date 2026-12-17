import { style } from '@vanilla-extract/css';
import { vars } from '@/styles/theme.css';

/** 체크박스 둘레까지 눌리게 여백을 준다 */
export const label = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: 8,
  margin: -8,
  fontSize: 13,
  color: vars.color.grey700,
  cursor: 'pointer',
  userSelect: 'none',
});

export const checkbox = style({
  width: 18,
  height: 18,
  margin: 0,
  flexShrink: 0,
  accentColor: vars.color.blue500,
  cursor: 'pointer',
});
