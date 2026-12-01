import type { AttachmentTarget } from '@/api/attachments';
import { useUploadAttachments } from '@/api/queries';

/**
 * 건을 저장한 뒤(새 건이면 받은 id 로) 고른 파일을 올린다.
 * 저장은 됐는데 파일이 실패하면 오류만 보여주고 모달은 그대로 둔다.
 */
export function useUploadAfterSave(target: AttachmentTarget) {
  const upload = useUploadAttachments();
  const run = (recordId: number, files: File[], onDone: () => void) => {
    if (files.length === 0) {
      onDone();
      return;
    }
    upload.mutate({ target, recordId, files }, { onSuccess: onDone });
  };
  return { run, isPending: upload.isPending, error: upload.error };
}
