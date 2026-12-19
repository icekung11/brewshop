import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/AuthContext';
import type { RoleCode } from '../../lib/api/types';
import { getRoleHomePath } from './CustomerOrGuestRoute';

interface RequireRoleProps {
  roles: RoleCode[];
  children: ReactNode;
}

export function RequireRole({ roles, children }: RequireRoleProps) {
  const { isAuthenticated, hasAnyRole } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (!hasAnyRole(roles)) {
    const fallbackPath = getRoleHomePath(hasAnyRole);
    return (
      <section role="alert" className="brew-state-box my-6">
        <span className="brew-badge brew-badge--error">ไม่มีสิทธิ์เข้าถึง</span>
        <h1 className="m-0 text-xl font-bold text-[#241C18]">
          คุณไม่มีสิทธิ์เข้าถึงหน้านี้
        </h1>
        <p className="brew-meta m-0 max-w-md">
          บัญชีของคุณไม่ได้รับอนุญาตให้เข้าใช้งานหน้านี้ กรุณากลับไปยังหน้าหลักของคุณ
        </p>
        <Link to={fallbackPath} className="brew-btn brew-btn--primary text-sm">
          กลับไปยังหน้าหลักของคุณ
        </Link>
      </section>
    );
  }

  return <>{children}</>;
}
