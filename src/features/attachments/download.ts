import { attachmentDownloadUrl, type Attachment } from '@/api/attachments';

/** 원래 이름으로 내려받기 (서명 링크를 받아 바로 연다) */
export async function downloadAttachment(attachment: Pick<Attachment, 'path' | 'name'>) {
  const url = await attachmentDownloadUrl(attachment);
  const a = document.createElement('a');
  a.href = url;
  a.download = attachment.name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const formatFileSize = (bytes: number | null) => {
  if (bytes === null) return '';
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
};
