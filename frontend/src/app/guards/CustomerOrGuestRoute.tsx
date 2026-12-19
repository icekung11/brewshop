import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { Spinner } from '../../components/Spinner';
import { useAuth } from '../../features/auth/AuthContext';

export function getRoleHomePath(hasAnyRole: (roles: ('CUSTOMER' | 'BARISTA' | 'ADMIN' | 'OWNER')[]) => boolean): string {
  if (hasAnyRole(['CUSTOMER'])) return '/menu';
  if (hasAnyRole(['OWNER']) && !hasAnyRole(['ADMIN'])) return '/owner';
  if (hasAnyRole(['ADMIN'])) return '/admin';
  if (hasAnyRole(['BARISTA'])) return '/staff';
  return '/';
}

export function CustomerOrGuestRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, restoring, hasAnyRole } = useAuth();

  if (restoring) {
    return (
      <div role="status" className="brew-state-box my-6">
        <Spinner />
        <span>กำลังตรวจสอบสิทธิ์การใช้งาน...</span>
      </div>
    );
  }

  if (isAuthenticated && !hasAnyRole(['CUSTOMER'])) {
    return <Navigate to={getRoleHomePath(hasAnyRole)} replace />;
  }

  return <>{children}</>;
}
