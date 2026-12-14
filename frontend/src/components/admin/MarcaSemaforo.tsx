import type { EstadoVerificado } from '@/types';

const ETIQUETAS: Record<EstadoVerificado, { texto: string; clase: string }> = {
  VERDE: { texto: 'Verde', clase: 'bg-green-100 text-green-700' },
  AMARILLO: { texto: 'Amarillo', clase: 'bg-amber-100 text-amber-700' },
  ROJO: { texto: 'Rojo', clase: 'bg-red-100 text-red-700' },
};

interface MarcaSemaforoProps {
  semaforo: EstadoVerificado;
}

export function MarcaSemaforo({ semaforo }: MarcaSemaforoProps) {
  const { texto, clase } = ETIQUETAS[semaforo];

  return (
    <span
      data-testid="marca-semaforo"
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${clase}`}
    >
      {texto}
    </span>
  );
}
