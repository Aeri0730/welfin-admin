import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { canOpen } from './access';
import { NoPermissionDialog } from './NoPermissionDialog';
import { useProfile } from './session';

/** 회사 직원(관리자·직원)만 들어오는 화면. 주소를 직접 쳐서 들어온 스타팩직원에게는 권한 안내를 띄운다 */
export function RequireCompanyMember() {
  const { data: profile } = useProfile();
  const { pathname } = useLocation();

  if (!profile) return null;
  if (canOpen(profile.role, pathname)) return <Outlet />;
  // 로그인 직후 첫 화면(홈)은 회수 화면으로 시작
  if (pathname === '/') return <Navigate to="/returns" replace />;
  return <NoPermission />;
}

function NoPermission() {
  const [open, setOpen] = useState(true);
  return <NoPermissionDialog open={open} onClose={() => setOpen(false)} />;
}
