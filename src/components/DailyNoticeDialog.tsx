import { useState, type ReactNode } from 'react';
import { today } from '@/lib/format';
import { readText, writeText } from '@/lib/storage';
import { Button } from './Button';
import { Dialog } from './Dialog';
import * as styles from './DailyNoticeDialog.css';

/** 이 알림에 오늘 '그만보기'를 눌렀는지 */
export const isNoticeHiddenToday = (storageKey: string) => readText(storageKey) === today();

interface DailyNoticeDialogProps {
  open: boolean;
  /** '오늘 그만보기'를 기억할 localStorage 키 (알림마다 다르게) */
  storageKey: string;
  title: ReactNode;
  children: ReactNode;
  /** 닫을 때 ('오늘 그만보기'는 여기서 저장한 뒤 부른다) */
  onClose: () => void;
  /** 확인 버튼을 눌렀을 때만 할 일 (예: 해당 탭으로 이동). 그 뒤 onClose 도 불린다 */
  onConfirm?: () => void;
}

/** 페이지에 들어왔을 때 띄우는 알림: '오늘 그만보기' + 확인 */
export function DailyNoticeDialog({ open, storageKey, title, children, onClose, onConfirm }: DailyNoticeDialogProps) {
  const [hideToday, setHideToday] = useState(false);

  const close = () => {
    if (hideToday) writeText(storageKey, today());
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      footer={
        <>
          <label className={styles.hideToday}>
            <input type="checkbox" checked={hideToday} onChange={(e) => setHideToday(e.target.checked)} />
            오늘 그만보기
          </label>
          <Button
            onClick={() => {
              onConfirm?.();
              close();
            }}
          >
            확인
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
