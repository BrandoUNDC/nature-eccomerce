import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../stores/auth.store';

export function RequireAdminAuth() {
  const location = useLocation();
  const { token, admin, setAdmin, clearSession } = useAuthStore();
  const [checking, setChecking] = useState(!admin && Boolean(token));

  useEffect(() => {
    let active = true;
    if (token && !admin) {
      authApi
        .me()
        .then((profile) => {
          if (active) setAdmin(profile);
        })
        .catch(() => {
          if (active) clearSession();
        })
        .finally(() => {
          if (active) setChecking(false);
        });
    } else {
      setChecking(false);
    }
    return () => {
      active = false;
    };
  }, [token, admin, setAdmin, clearSession]);

  if (!token) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Verificando sesión...
        </p>
      </div>
    );
  }

  return <Outlet />;
}
