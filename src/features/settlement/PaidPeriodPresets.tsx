import { Button } from '@/components/Button';
import { today } from '@/lib/format';
import { PAID_PERIOD_PRESETS, type PaidPeriod } from './paidPeriod';
import * as s from './PaidPeriodPresets.css';

interface PaidPeriodPresetsProps {
  value: PaidPeriod;
  onChange: (period: PaidPeriod) => void;
}

/** 입금 완료일 기간 빠른 선택 (전체 · 일주일 · 한 달 · 세 달) */
export function PaidPeriodPresets({ value, onChange }: PaidPeriodPresetsProps) {
  const todayString = today();
  return (
    <div className={s.row} role="group" aria-label="입금 완료일 기간">
      {PAID_PERIOD_PRESETS.map(({ label, periodOf }) => {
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
