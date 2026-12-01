import { useMemo } from 'react';
import type { Attachment, AttachmentTarget } from '@/api/attachments';
import { useAttachments } from '@/api/queries';

const NONE: Attachment[] = [];

/** 건 id → 붙은 파일 목록 */
export function useAttachmentMap(target: AttachmentTarget) {
  const query = useAttachments(target);
  const map = useMemo(() => {
    const result = new Map<number, Attachment[]>();
    for (const file of query.data ?? []) {
      const list = result.get(file.recordId) ?? [];
      list.push(file);
      result.set(file.recordId, list);
    }
    return result;
  }, [query.data]);
  return { filesOf: (recordId: number) => map.get(recordId) ?? NONE, error: query.error };
}
