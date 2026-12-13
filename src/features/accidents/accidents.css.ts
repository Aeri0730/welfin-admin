import { style, styleVariants } from '@vanilla-extract/css';
import { media, vars } from '@/styles/theme.css';

/* ---------- 목록 ---------- */

export const clickRow = style({
  cursor: 'pointer',
  selectors: { '&:hover': { background: vars.color.grey50 } },
});

/** 표 전체 폭이 이보다 좁으면 카드 목록으로 보여준다 */
const WIDE_TABLE = 'screen and (min-width: 1200px)';

export const wideOnly = style({
  display: 'none',
  '@media': { [WIDE_TABLE]: { display: 'block' } },
});
export const narrowOnly = style({
  '@media': { [WIDE_TABLE]: { display: 'none' } },
});

/** 가로 스크롤 없이 화면 폭에 맞추는 표: 열 너비를 고정하고 긴 글자는 줄바꿈 */
export const table = style({ tableLayout: 'fixed', fontSize: 14, whiteSpace: 'normal' });

/** 너비를 정하지 않은 상품·사고 내용 열이 남은 폭을 나눠 갖는다 */
export const col = styleVariants({
  kind: { width: 120 },
  status: { width: 92 },
  invoice: { width: 150 },
  recipient: { width: 120 },
  amount: { width: 120 },
  files: { width: 160 },
});

export const th = style({
  padding: '10px 8px',
  textAlign: 'left',
  fontSize: 13,
  fontWeight: 600,
  color: vars.color.grey500,
  borderBottom: `1px solid ${vars.color.grey200}`,
  wordBreak: 'keep-all',
});

export const td = style({
  padding: '12px 8px',
  borderBottom: `1px solid ${vars.color.grey100}`,
  color: vars.color.grey800,
  verticalAlign: 'top',
  wordBreak: 'keep-all',
  overflowWrap: 'anywhere',
});

/** 칸 안 둘째 줄 */
export const sub = style({ display: 'block', marginTop: 4, fontSize: 13, color: vars.color.grey500 });

/** 사고 내용: 세 줄까지만 */
export const clamp = style({
  display: '-webkit-box',
  WebkitLineClamp: 3,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
});

export const cardRight = style({ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 });

/* ---------- 모달 ---------- */

export const formGrid = style({
  display: 'grid',
  gap: 12,
  marginTop: 16,
  gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
  '@media': {
    [media.tablet]: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
  },
});

export const full = style({ gridColumn: '1 / -1' });

/** 두 칸 차지 */
export const wide2 = style({ gridColumn: 'span 2' });

/** 상세 주소: 주소칸 바로 아래에 맞춘다 (모바일은 한 줄 전체) */
export const addressDetail = style({
  gridColumn: '1 / -1',
  '@media': {
    [media.tablet]: { gridColumn: '2 / span 2' },
  },
});

export const groupTitle = style({
  gridColumn: '1 / -1',
  marginTop: 8,
  fontSize: 13,
  fontWeight: 700,
  color: vars.color.grey600,
});

export const footer = style({ display: 'flex', width: '100%', gap: 8 });
export const spacer = style({ flex: 1 });

/** 입력칸 안 아이콘 버튼 (우편번호 돋보기) */
export const iconButton = style({
  display: 'grid',
  placeItems: 'center',
  width: 36,
  height: 36,
  border: 0,
  borderRadius: vars.radius.sm,
  background: 'transparent',
  color: vars.color.grey600,
  cursor: 'pointer',
  selectors: {
    '&:hover': { background: vars.color.grey100, color: vars.color.grey900 },
    '&:focus-visible': { outline: `2px solid ${vars.color.blue500}`, outlineOffset: 1 },
  },
});

/** 사고 유형 고르기 (분실 / 파손 / 운임) */
export const kindPicker = style({ gridColumn: '1 / -1', display: 'flex', gap: 8 });

export const kindOption = style({
  flex: 1,
  padding: '12px 8px',
  border: 0,
  borderRadius: vars.radius.md,
  background: vars.color.grey100,
  color: vars.color.grey600,
  fontSize: 15,
  fontWeight: 600,
  cursor: 'pointer',
  transition: 'background 0.15s ease, color 0.15s ease',
  selectors: {
    '&:hover': { background: vars.color.grey200 },
    '&[aria-pressed="true"]': { background: vars.color.blue50, color: vars.color.blue500 },
    '&:focus-visible': { outline: `2px solid ${vars.color.blue500}`, outlineOffset: 2 },
  },
});

/** 운임 차액 안내 */
export const diffNote = style({ gridColumn: '1 / -1', fontSize: 14, color: vars.color.grey700 });
export const diffPlus = style({ color: vars.color.red500, fontWeight: 700 });

/** 증빙 체크리스트 */
export const checklist = style({ gridColumn: '1 / -1', display: 'flex', flexWrap: 'wrap', gap: 8 });

export const checkItem = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 12px',
  borderRadius: 999,
  background: vars.color.grey100,
  fontSize: 14,
  color: vars.color.grey700,
  cursor: 'pointer',
  userSelect: 'none',
});

export const checkbox = style({
  width: 16,
  height: 16,
  margin: 0,
  accentColor: vars.color.blue500,
  cursor: 'pointer',
});
