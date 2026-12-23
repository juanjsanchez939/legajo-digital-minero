import type { ReactNode } from 'react';
import { useEsEscritorio } from '@/hooks/useEsEscritorio';
import { PantallaSoloMovil } from './PantallaSoloMovil';

interface SoloMovilGuardProps {
  children: ReactNode;
}

/**
 * Restringe el acceso al portal de empleados únicamente a dispositivos móviles (< 1024px).
 * En PC o notebook muestra la pantalla informativa con QR y enlace por WhatsApp.
 */
export function SoloMovilGuard({ children }: SoloMovilGuardProps) {
  const esEscritorio = useEsEscritorio();

  if (esEscritorio) {
    return <PantallaSoloMovil />;
  }

  return <>{children}</>;
}
