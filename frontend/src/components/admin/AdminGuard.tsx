import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface AdminGuardProps {
  children: ReactNode;
}

/** Protege las rutas del panel RRHH: solo ADMINISTRADOR autenticado. */
export function AdminGuard({ children }: AdminGuardProps) {
  const { isAuthenticated, usuario } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }
  if (usuario?.rol !== 'ADMINISTRADOR') {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}
