import { style } from '@vanilla-extract/css';
import { vars } from '@/styles/theme.css';

export const hideToday = style({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginRight: 'auto',
  fontSize: 14,
  color: vars.color.grey600,
  cursor: 'pointer',
});
