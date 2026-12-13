import type { Role } from '@/api/types';

/** 스타팩직원(returns)이 열 수 있는 화면 */
const RETURNS_ONLY_PATHS = new Set(['/returns', '/returns/accidents']);

/** 이 권한으로 이 화면을 열 수 있는지 (프로필을 아직 못 불러왔으면 막지 않는다) */
export function canOpen(role: Role | undefined, path: string): boolean {
  return role !== 'returns' || RETURNS_ONLY_PATHS.has(path);
}
