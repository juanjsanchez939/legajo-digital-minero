import type { EstadoVerificado } from '@/types';

const CONFIG_SEMAFORO: Record<
  EstadoVerificado,
  { etiqueta: string; claseCirculo: string }
> = {
  VERDE: {
    etiqueta: 'APTO — VIGENTE',
    claseCirculo: 'bg-green-500 shadow-[0_0_50px_rgba(34,197,94,0.55)]',
  },
  AMARILLO: {
    etiqueta: 'ATENCIÓN — PRÓXIMO A VENCER / EN REVISIÓN',
    claseCirculo: 'bg-amber-400 shadow-[0_0_50px_rgba(251,191,36,0.55)]',
  },
  ROJO: {
    etiqueta: 'NO APTO — DOCUMENTACIÓN VENCIDA / FALTANTE / OBSERVADA',
    claseCirculo: 'bg-red-600 shadow-[0_0_50px_rgba(220,38,38,0.55)]',
  },
};

interface TarjetaSemaforoProps {
  semaforo: EstadoVerificado;
  motivo?: string | null;
}

export function TarjetaSemaforo({ semaforo, motivo }: TarjetaSemaforoProps) {
  const { etiqueta, claseCirculo } = CONFIG_SEMAFORO[semaforo];

  return (
    <div
      className="rounded-xl bg-white p-6 shadow"
      data-testid="tarjeta-semaforo"
    >
      <h2 className="text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
        Mi estado de aptitud
      </h2>
      <div
        className={`mx-auto mt-4 flex h-44 w-44 items-center justify-center rounded-full ${claseCirculo}`}
      >
        <span className="px-5 text-center text-sm font-bold leading-tight text-white">
          {etiqueta}
        </span>
      </div>
      {motivo && (
        <p className="mt-4 text-center text-sm font-medium text-slate-600">
          {motivo}
        </p>
      )}
    </div>
  );
}
