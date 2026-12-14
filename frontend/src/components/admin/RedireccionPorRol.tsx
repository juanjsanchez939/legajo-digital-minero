import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

interface RedireccionPorRolProps {
  children: ReactNode;
}

/** Los administradores aterrizan en /admin; el resto sigue al flujo de trabajador. */
export function RedireccionPorRol({ children }: RedireccionPorRolProps) {
  const { usuario } = useAuth();

  if (usuario?.rol === 'ADMINISTRADOR') {
    return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
}
