import { supabase } from '@/lib/supabase';

/** 파일이 붙는 곳: 정산(판매처 대금 수령·거래처 입금 일정) / 배차비 / 사고접수(0037) */
export type AttachmentTarget = 'settlement' | 'dispatch' | 'accident';

export interface Attachment {
  id: number;
  target: AttachmentTarget;
  recordId: number;
  name: string;
  path: string;
  size: number | null;
  createdAt: string;
}

const BUCKET = 'settlement-files';
const MIGRATION_HINT = '파일 첨부 칸이 없어요. supabase/migrations/0031_settlement_files.sql 을 먼저 실행해주세요';

const isMissing = (error: { code?: string; message: string }) =>
  ['42P01', 'PGRST205'].includes(error.code ?? '') || /bucket not found/i.test(error.message);

function toError(error: { code?: string; message: string }): Error {
  if (isMissing(error)) return new Error(MIGRATION_HINT);
  return new Error(error.message);
}

interface Row {
  id: number;
  target: AttachmentTarget;
  record_id: number;
  name: string;
  path: string;
  size: number | null;
  created_at: string;
}

/** 한 종류(정산/배차비)에 붙은 파일 전부. 0031 실행 전이면 빈 목록 */
export async function fetchAttachments(target: AttachmentTarget): Promise<Attachment[]> {
  const { data, error } = await supabase
    .from('settlement_files')
    .select('id, target, record_id, name, path, size, created_at')
    .eq('target', target)
    .order('created_at', { ascending: true })
    .returns<Row[]>();
  if (error) {
    if (isMissing(error)) return [];
    throw toError(error);
  }
  return data.map((row) => ({
    id: row.id,
    target: row.target,
    recordId: row.record_id,
    name: row.name,
    path: row.path,
    size: row.size,
    createdAt: row.created_at,
  }));
}

/** 버킷 경로에는 한글·공백을 쓰지 않는다 (확장자만 남김) */
function storagePath(target: AttachmentTarget, recordId: number, file: File) {
  const ext = /\.([A-Za-z0-9]{1,10})$/.exec(file.name)?.[1]?.toLowerCase();
  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${target}/${recordId}/${key}${ext ? `.${ext}` : ''}`;
}

export async function uploadAttachments({
  target,
  recordId,
  files,
}: {
  target: AttachmentTarget;
  recordId: number;
  files: File[];
}): Promise<number> {
  for (const file of files) {
    const path = storagePath(target, recordId, file);
    const uploaded = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined });
    if (uploaded.error) throw toError(uploaded.error);
    const { error } = await supabase
      .from('settlement_files')
      .insert({ target, record_id: recordId, name: file.name, path, size: file.size });
    if (error) {
      await supabase.storage.from(BUCKET).remove([path]);
      throw toError(error);
    }
  }
  return files.length;
}

export async function deleteAttachment(attachment: Pick<Attachment, 'id' | 'path'>): Promise<void> {
  const removed = await supabase.storage.from(BUCKET).remove([attachment.path]);
  if (removed.error) throw toError(removed.error);
  const { error } = await supabase.from('settlement_files').delete().eq('id', attachment.id);
  if (error) throw toError(error);
}

/** 건을 지울 때 붙은 파일도 같이 지운다 (0031 실행 전이면 그냥 넘어감) */
export async function deleteAttachmentsOf(target: AttachmentTarget, recordId: number): Promise<void> {
  const { data, error } = await supabase
    .from('settlement_files')
    .select('id, path')
    .eq('target', target)
    .eq('record_id', recordId)
    .returns<Array<{ id: number; path: string }>>();
  if (error) {
    if (isMissing(error)) return;
    throw toError(error);
  }
  if (data.length === 0) return;
  const removed = await supabase.storage.from(BUCKET).remove(data.map((f) => f.path));
  if (removed.error) throw toError(removed.error);
  const deleted = await supabase.from('settlement_files').delete().in('id', data.map((f) => f.id));
  if (deleted.error) throw toError(deleted.error);
}

/** 원래 파일 이름으로 내려받는 1분짜리 링크 */
export async function attachmentDownloadUrl(attachment: Pick<Attachment, 'path' | 'name'>): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(attachment.path, 60, {
    download: attachment.name,
  });
  if (error) throw toError(error);
  return data.signedUrl;
}
