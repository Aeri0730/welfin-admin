import { style } from '@vanilla-extract/css';
import { vars } from '@/styles/theme.css';

export const groups = style({ display: 'flex', flexDirection: 'column', gap: 16 });

export const groupTitle = style({ fontSize: 14, fontWeight: 700, color: vars.color.grey700, marginBottom: 6 });

export const list = style({ display: 'flex', flexDirection: 'column', gap: 4, margin: 0, padding: 0, listStyle: 'none' });

export const row = style({
  display: 'flex',
  justifyContent: 'space-between',
  gap: 12,
  fontSize: 14,
  color: vars.color.grey800,
});

export const name = style({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });

export const amount = style({ flexShrink: 0, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: vars.color.red500 });
