import { style } from '@vanilla-extract/css';
import { media } from '@/styles/theme.css';

/** 카드가 넉넉히 들어가는 데스크톱 / 큰 모니터 */
const roomy = 'screen and (min-width: 1280px)';
const wide = 'screen and (min-width: 1600px)';

/**
 * 반품 | 교환 | 통합. 모바일만 한 줄에 하나씩 쌓고, 그보다 넓으면 늘 셋을 나란히 둔다.
 * 큰 모니터에서는 카드 하나가 520px 까지 커진다 (본문 폭도 따라 넓어진다)
 */
export const reasonGrid = style({
  display: 'grid',
  gap: 32,
  gridTemplateColumns: 'minmax(0, 1fr)',
  '@media': {
    [media.tablet]: { gap: 20, gridTemplateColumns: 'repeat(3, minmax(0, 520px))' },
    [roomy]: { gap: 32 },
  },
});

/** 그래프 카드 여백 (자리가 있으면 기본 카드보다 넉넉하게) */
export const reasonCard = style({
  selectors: { [`${reasonGrid} > &`]: { padding: 24 } },
  '@media': {
    [media.tablet]: { selectors: { [`${reasonGrid} > &`]: { padding: 16 } } },
    [roomy]: { selectors: { [`${reasonGrid} > &`]: { padding: 32 } } },
    [wide]: { selectors: { [`${reasonGrid} > &`]: { padding: 40 } } },
  },
});

/** 그래프 아래 안내 문구 */
export const note = style({ marginTop: 16 });
