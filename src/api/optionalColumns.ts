/**
 * 마이그레이션을 아직 실행하지 않아 없는 칸이 있으면 그 칸만 빼고 다시 읽는다.
 * (새 칸을 추가한 배포가 먼저 나가도 화면이 깨지지 않게)
 */
type ReadResult = { error: { message: string; code?: string } | null };

/** 없는 칸을 읽거나 쓸 때 나는 오류 (Postgres 42703 / PostgREST PGRST204) */
export const isMissingColumn = (error: { code?: string; message: string }) =>
  error.code === '42703' || error.code === 'PGRST204';

export async function readWithOptionalColumns<R extends ReadResult>(
  baseColumns: string,
  optionalColumns: string[],
  read: (columns: string) => PromiseLike<R>,
): Promise<R> {
  let optional = [...optionalColumns];
  let result = await read([baseColumns, ...optional].join(', '));
  while (result.error && isMissingColumn(result.error) && optional.length > 0) {
    const message = result.error.message;
    // 'returns.mis_shipped' 처럼 테이블 이름이 붙거나 "kind" · 'kind' 처럼 따옴표로 온다
    const missing = optional.find((column) =>
      [`.${column}`, `"${column}"`, `'${column}'`].some((form) => message.includes(form)),
    );
    // 어느 칸인지 모르면 선택 칸을 모두 빼고 읽는다
    optional = missing ? optional.filter((column) => column !== missing) : [];
    result = await read([baseColumns, ...optional].join(', '));
  }
  return result;
}
