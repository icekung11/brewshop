import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spinner } from '../../components/Spinner';
import { useAuth } from '../../features/auth/AuthContext';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, restoring } = useAuth();
  const location = useLocation();

  if (restoring) {
    return (
      <div role="status" className="brew-state-box my-6">
        <Spinner />
        <span>กำลังตรวจสอบเซสชันของคุณ...</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
