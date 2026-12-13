import { useRef, useState } from 'react';
import type { Attachment } from '@/api/attachments';
import { useDeleteAttachment } from '@/api/queries';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { ErrorBox } from '@/components/ui';
import { cx } from '@/lib/cx';
import { downloadAttachment, formatFileSize } from './download';
import * as s from './attachments.css';

/** 한 파일 최대 크기 (Supabase 무료 요금제 기본 한도) */
const MAX_FILE_BYTES = 50 * 1024 * 1024;

interface AttachmentPickerProps {
  /** 이미 올라간 파일 (수정할 때) */
  saved: Attachment[];
  /** 저장 누르면 올라갈 파일 */
  pending: File[];
  onPendingChange: (files: File[]) => void;
  /** 칸 제목 (기본: 관련 파일) */
  title?: string;
  /** 파일이 없을 때 안내 */
  emptyText?: string;
}

/**
 * 수정·추가 모달의 '관련 파일' 칸.
 * 새로 고른 파일은 저장할 때 올라가고, 이미 올라간 파일은 여기서 바로 내려받거나 지운다.
 */
export function AttachmentPicker({
  saved,
  pending,
  onPendingChange,
  title = '관련 파일',
  emptyText = '세금계산서·거래명세서 같은 파일을 올려두면 표에서 바로 내려받을 수 있어요',
}: AttachmentPickerProps) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const remove = useDeleteAttachment();
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const handleAdd = (list: FileList | null) => {
    const files = [...(list ?? [])];
    const tooBig = files.filter((f) => f.size > MAX_FILE_BYTES);
    if (tooBig.length > 0) toast(`50MB 넘는 파일은 올릴 수 없어요: ${tooBig.map((f) => f.name).join(', ')}`);
    onPendingChange([...pending, ...files.filter((f) => f.size <= MAX_FILE_BYTES)]);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleRemoveSaved = (file: Attachment) => {
    if (confirmId !== file.id) {
      setConfirmId(file.id);
      return;
    }
    remove.mutate(file, {
      onSuccess: () => {
        setConfirmId(null);
        toast('파일을 지웠어요');
      },
    });
  };

  return (
    <div className={s.picker}>
      <div className={s.pickerHead}>
        <span className={s.pickerTitle}>{title}</span>
        <Button size="sm" variant="weak" onClick={() => inputRef.current?.click()}>
          <Icon name="upload" size={14} />
          파일 추가
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className={s.hiddenInput}
          onChange={(e) => handleAdd(e.target.files)}
        />
      </div>

      {saved.length === 0 && pending.length === 0 ? (
        <p className={s.empty}>{emptyText}</p>
      ) : (
        <div className={s.fileList}>
          {saved.map((file) => (
            <div key={file.id} className={s.fileRow}>
              <span className={s.fileName}>{file.name}</span>
              <span className={s.fileMeta}>{formatFileSize(file.size)}</span>
              <button
                type="button"
                className={s.iconButton}
                aria-label={`${file.name} 내려받기`}
                onClick={() => downloadAttachment(file).catch((error: Error) => toast(error.message))}
              >
                <Icon name="download" size={16} />
              </button>
              <button
                type="button"
                className={cx(s.iconButton, confirmId === file.id && s.danger)}
                aria-label={confirmId === file.id ? `${file.name} 정말 지우기` : `${file.name} 지우기`}
                title={confirmId === file.id ? '한 번 더 누르면 지워져요' : '지우기'}
                disabled={remove.isPending}
                onClick={() => handleRemoveSaved(file)}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          ))}
          {pending.map((file, index) => (
            <div key={`${file.name}-${index}`} className={s.fileRow}>
              <span className={s.fileName}>{file.name}</span>
              <span className={s.fileMeta}>{formatFileSize(file.size)} · 저장하면 올라가요</span>
              <button
                type="button"
                className={s.iconButton}
                aria-label={`${file.name} 빼기`}
                onClick={() => onPendingChange(pending.filter((_, i) => i !== index))}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
      {remove.error && <ErrorBox error={remove.error} />}
    </div>
  );
}
