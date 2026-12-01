import { style } from '@vanilla-extract/css';
import { vars } from '@/styles/theme.css';

/** 표 칸: 파일 이름 링크를 세로로 */
export const links = style({ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start' });

export const link = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  maxWidth: 180,
  padding: 0,
  border: 'none',
  background: 'none',
  color: vars.color.blue500,
  fontSize: 13,
  cursor: 'pointer',
  textAlign: 'left',
  selectors: { '&:hover': { textDecoration: 'underline' } },
});

export const linkName = style({ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });

/** 모달 안 파일 칸 */
export const picker = style({ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: 8 });

export const pickerHead = style({ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 });

export const pickerTitle = style({ fontSize: 13, fontWeight: 600, color: vars.color.grey600 });

export const fileList = style({ display: 'flex', flexDirection: 'column', gap: 6 });

export const fileRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 12px',
  borderRadius: vars.radius.md,
  background: vars.color.grey50,
  fontSize: 14,
  color: vars.color.grey900,
});

export const fileName = style({ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });

export const fileMeta = style({ fontSize: 12, color: vars.color.grey500, flexShrink: 0 });

export const iconButton = style({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 28,
  height: 28,
  border: 'none',
  borderRadius: vars.radius.sm,
  background: 'none',
  color: vars.color.grey600,
  cursor: 'pointer',
  selectors: { '&:hover': { background: vars.color.grey100 }, '&:disabled': { opacity: 0.4, cursor: 'default' } },
});

export const empty = style({ fontSize: 13, color: vars.color.grey500 });

export const hiddenInput = style({ display: 'none' });

export const danger = style({ color: vars.color.red500 });
