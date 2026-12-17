import { Button } from '@/components/Button';
import { today } from '@/lib/format';
import { DUE_PERIOD_PRESETS, type DuePeriod } from './duePeriod';
import * as s from './DuePeriodPresets.css';

interface DuePeriodPresetsProps {
  value: DuePeriod;
  onChange: (period: DuePeriod) => void;
}

/** 입금예정일 기간 빠른 선택 (전체 · 일주일 · 한 달 · 세 달) */
export function DuePeriodPresets({ value, onChange }: DuePeriodPresetsProps) {
  const todayString = today();
  return (
    <div className={s.row} role="group" aria-label="입금예정일 기간">
      {DUE_PERIOD_PRESETS.map(({ label, periodOf }) => {
        const period = periodOf(todayString);
        const selected = period.from === value.from && period.to === value.to;
        return (
          <Button
            key={label}
            size="sm"
            variant={selected ? 'secondary' : 'weak'}
            aria-pressed={selected}
            onClick={() => onChange(period)}
          >
            {label}
          </Button>
        );
      })}
    </div>
  );
}
