import { useState, type MouseEvent } from 'react';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/format';
import type { ReasonSlice } from './productReturns';
import * as s from './ReasonDonut.css';

const SIZE = 220;
const CENTER = SIZE / 2;
const OUTER = 106;
const INNER = 70;
/** 한 바퀴를 꽉 채우면 호가 사라지므로 아주 조금 덜 그린다 */
const FULL_TURN = Math.PI * 2 - 0.0001;

const pointAt = (radius: number, angle: number) =>
  `${CENTER + radius * Math.sin(angle)} ${CENTER - radius * Math.cos(angle)}`;

/** 12시에서 시계 방향으로 start ~ end 만큼의 도넛 조각 */
function arcPath(start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0;
  return [
    `M ${pointAt(OUTER, start)}`,
    `A ${OUTER} ${OUTER} 0 ${large} 1 ${pointAt(OUTER, end)}`,
    `L ${pointAt(INNER, end)}`,
    `A ${INNER} ${INNER} 0 ${large} 0 ${pointAt(INNER, start)}`,
    'Z',
  ].join(' ');
}

/** 조각마다 시작·끝 각도를 붙인다 */
function withAngles(slices: ReasonSlice[], total: number) {
  let before = 0;
  return slices.map((slice) => {
    const start = (before / total) * FULL_TURN;
    before += slice.count;
    return { slice, path: arcPath(start, (before / total) * FULL_TURN) };
  });
}

/** 사유별 도넛 그래프. 가운데는 총 건수, 조각이나 목록에 마우스를 올리면(모바일은 누르면) 그 사유의 건수 */
export function ReasonDonut({ title, slices }: { title: string; slices: ReasonSlice[] }) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const total = slices.reduce((sum, slice) => sum + slice.count, 0);
  const active = slices.find((slice) => slice.key === activeKey);
  const percentOf = (count: number) => `${Math.round((count / total) * 100)}%`;
  const dimmed = (key: string) => active !== undefined && active.key !== key;

  /** 조각·목록 공통. 터치는 손을 떼도 선택이 남고, 빈 곳을 누르면 풀린다 */
  const selectOn = (key: string) => ({
    onPointerEnter: () => setActiveKey(key),
    onClick: (e: MouseEvent) => {
      e.stopPropagation();
      setActiveKey(key);
    },
  });

  return (
    <div
      className={s.root}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setActiveKey(null)}
      onClick={() => setActiveKey(null)}
    >
      <div className={s.chart}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${title} 총 ${formatNumber(total)}건`}>
          {withAngles(slices, total).map(({ slice, path }) => (
            <path
              key={slice.key}
              d={path}
              fill={slice.color}
              className={cx(s.slice, slices.length > 1 && s.sliceGap, dimmed(slice.key) && s.dimmed)}
              {...selectOn(slice.key)}
            />
          ))}
        </svg>
        <div className={s.center} aria-hidden>
          <span className={s.centerValue}>{formatNumber(active?.count ?? total)}건</span>
          <span className={s.centerLabel}>{active ? `${active.label} ${percentOf(active.count)}` : '전체'}</span>
        </div>
      </div>

      <ul className={s.legend}>
        {slices.map((slice) => (
          <li
            key={slice.key}
            className={cx(s.legendItem, dimmed(slice.key) && s.dimmed)}
            {...selectOn(slice.key)}
          >
            <span className={s.dot} style={{ background: slice.color }} />
            <span className={s.legendLabel}>{slice.label}</span>
            <span className={s.legendCount}>{formatNumber(slice.count)}건</span>
            <span className={s.legendPercent}>{percentOf(slice.count)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
