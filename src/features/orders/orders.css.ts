import { style, styleVariants } from '@vanilla-extract/css';
import { media, vars } from '@/styles/theme.css';

/* ---------- 목록 ---------- */

export const clickRow = style({
  cursor: 'pointer',
  selectors: { '&:hover': { background: vars.color.grey50 } },
});

export const nowrap = style({ whiteSpace: 'nowrap' });

/** 주소·요구사항처럼 긴 칸: 줄바꿈 허용 (표가 옆으로 넘치지 않게) */
export const longCell = style({ whiteSpace: 'normal', wordBreak: 'keep-all', minWidth: 140 });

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
export const orderTable = style({ tableLayout: 'fixed', fontSize: 14, whiteSpace: 'normal' });

/** 너비를 정하지 않은 주소·상품 열이 남은 폭을 나눠 갖는다 */
export const col = styleVariants({
  confirm: { width: 84 },
  date: { width: 92 },
  recipient: { width: 116 },
  quantity: { width: 84 },
  note: { width: '10%' },
  invoice: { width: 100 },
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
  // 송장번호·품번처럼 띄어쓰기 없는 긴 글자도 칸을 넘지 않게
  overflowWrap: 'anywhere',
});

/** 칸 안 둘째 줄 */
export const sub = style({ display: 'block', marginTop: 4, fontSize: 13, color: vars.color.grey500 });

export const cardRight = style({ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 });

/** 페이지 오른쪽 위 오늘 날짜 */
export const todayLabel = style({
  fontSize: 15,
  fontWeight: 700,
  color: vars.color.grey700,
  whiteSpace: 'nowrap',
});

/** 표 안 고유번호 (앞 8자리) */
export const code = style({
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  fontSize: 12,
  color: vars.color.grey600,
  whiteSpace: 'nowrap',
});

/** 발주 확인 칩 (담당자는 눌러서 바꾼다) */
const chipBase = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  height: 28,
  padding: '0 10px',
  border: 0,
  borderRadius: 999,
  fontSize: 13,
  fontWeight: 600,
  whiteSpace: 'nowrap',
});

export const chip = styleVariants({
  confirmed: [chipBase, { background: vars.color.green50, color: vars.color.green500 }],
  pending: [chipBase, { background: vars.color.grey100, color: vars.color.grey600 }],
});

export const chipButton = style({
  cursor: 'pointer',
  transition: 'filter 0.15s ease',
  selectors: {
    '&:hover:not(:disabled)': { filter: 'brightness(0.96)' },
    '&:disabled': { cursor: 'progress', opacity: 0.6 },
    '&:focus-visible': { outline: `2px solid ${vars.color.blue500}`, outlineOffset: 2 },
  },
});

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

/** 두 칸 차지 (모바일은 한 줄 전체) */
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

/** 판매처상품명: 고르기/직접 입력 칸 + 오른쪽 전환 버튼 */
export const productRow = style({ display: 'flex', alignItems: 'flex-start', gap: 8 });
export const grow = style({ flex: 1, minWidth: 0 });
/** 라벨 높이만큼 내려서 입력칸과 나란히 */
export const manualToggle = style({ marginTop: 26, height: 48, flexShrink: 0, whiteSpace: 'nowrap' });

/** 엑셀 신청: 건수 안내 + 전체 상품 고르기 한 줄 */
export const importSummary = style({ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' });
export const bulkProduct = style({ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', width: 300 });
