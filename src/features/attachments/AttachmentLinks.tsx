import { useState } from 'react';
import type { Attachment } from '@/api/attachments';
import { Icon } from '@/components/Icon';
import { useToast } from '@/components/Toast';
import { downloadAttachment } from './download';
import * as s from './attachments.css';

/**
 * 표의 '관련 파일' 칸: 누르면 바로 내려받는다.
 * 줄을 누르면 수정 모달이 열리므로 여기 클릭은 줄까지 올라가지 않게 막는다.
 */
export function AttachmentLinks({ files }: { files: Attachment[] }) {
  const toast = useToast();
  const [busy, setBusy] = useState<number | null>(null);
  if (files.length === 0) return <span className={s.empty}>-</span>;

  const handleClick = (file: Attachment) => {
    setBusy(file.id);
    downloadAttachment(file)
      .catch((error: Error) => toast(error.message))
      .finally(() => setBusy(null));
  };

  return (
    <div className={s.links} onClick={(e) => e.stopPropagation()}>
      {files.map((file) => (
        <button
          key={file.id}
          type="button"
          className={s.link}
          title={`${file.name} 내려받기`}
          disabled={busy === file.id}
          onClick={() => handleClick(file)}
        >
          <Icon name="download" size={14} />
          <span className={s.linkName}>{file.name}</span>
        </button>
      ))}
    </div>
  );
}
