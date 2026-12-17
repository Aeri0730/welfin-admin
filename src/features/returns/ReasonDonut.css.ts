import { style } from '@vanilla-extract/css';
import { vars } from '@/styles/theme.css';

/** 목록 글자는 카드 폭(cqw)에 맞춰 조금 줄어든다 */
export const root = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 28,
  containerType: 'inline-size',
});

/** 카드 폭에 맞춰 줄어든다. 가운데 글자는 이 폭에 비례(cqw)해서 커지고 작아진다 */
export const chart = style({ position: 'relative', width: '100%', maxWidth: 440, containerType: 'inline-size' });

export const slice = style({ transition: 'opacity 0.15s' });

/** 조각 사이 2px 틈 (카드 바탕색) */
export const sliceGap = style({ stroke: vars.color.white, strokeWidth: 2 });

export const dimmed = style({ opacity: 0.35 });

export const center = style({
  position: 'absolute',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 2,
  pointerEvents: 'none',
});

export const centerValue = style({ fontSize: '12cqw', fontWeight: 700, letterSpacing: '-0.02em', color: vars.color.grey900 });

export const centerLabel = style({
  maxWidth: '56cqw',
  fontSize: 'max(12px, 4.4cqw)',
  textAlign: 'center',
  wordBreak: 'keep-all',
  color: vars.color.grey600,
});

/** 넓은 카드에서도 이름과 건수가 멀어지지 않게 폭을 제한한다 */
export const legend = style({ width: '100%', maxWidth: 460 });

export const legendItem = style({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 0',
  fontSize: 'clamp(13px, 6cqw, 16px)',
  color: vars.color.grey700,
  transition: 'opacity 0.15s',
});

export const dot = style({ flexShrink: 0, width: 10, height: 10, borderRadius: 3 });

export const legendLabel = style({ flex: 1, minWidth: 0 });

export const legendCount = style({ fontWeight: 600, color: vars.color.grey900, fontVariantNumeric: 'tabular-nums' });

export const legendPercent = style({
  width: '2.75em',
  textAlign: 'right',
  color: vars.color.grey500,
  fontVariantNumeric: 'tabular-nums',
});
