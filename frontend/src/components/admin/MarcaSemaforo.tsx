import type { EstadoVerificado } from '@/types';
import { StatusBadge } from '@/components/ui/status-badge';

const ETIQUETAS: Record<EstadoVerificado, string> = {
  VERDE: 'Verde',
  AMARILLO: 'Amarillo',
  ROJO: 'Rojo',
};

interface MarcaSemaforoProps {
  semaforo: EstadoVerificado;
}

export function MarcaSemaforo({ semaforo }: MarcaSemaforoProps) {
  return (
    <span data-testid="marca-semaforo" className="inline-flex">
      <StatusBadge status={semaforo} label={ETIQUETAS[semaforo]} size="sm" />
    </span>
  );
}
