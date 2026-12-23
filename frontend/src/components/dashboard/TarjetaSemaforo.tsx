import {
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react';
import type { EstadoVerificado } from '@/types';

const CONFIG_SEMAFORO: Record<
  EstadoVerificado,
  {
    etiqueta: string;
    codigoPlanta: string;
    icon: LucideIcon;
    marcoExterno: string;
    emblema: string;
    textoEstado: string;
    motivoBox: string;
    barraSuperior: string;
  }
> = {
  VERDE: {
    etiqueta: 'APTO — VIGENTE',
    codigoPlanta: 'Ingreso habilitado',
    icon: CheckCircle2,
    marcoExterno: 'border-signal-green-border bg-signal-green-soft',
    emblema: 'bg-signal-green text-white',
    textoEstado: 'text-signal-green',
    motivoBox: 'border-signal-green-border bg-signal-green-soft text-signal-green',
    barraSuperior: 'bg-signal-green',
  },
  AMARILLO: {
    etiqueta: 'ATENCIÓN — PRÓXIMO A VENCER / EN REVISIÓN',
    codigoPlanta: 'Revisión requerida',
    icon: AlertTriangle,
    marcoExterno: 'border-signal-amber-border bg-signal-amber-soft',
    emblema: 'bg-signal-amber text-white',
    textoEstado: 'text-signal-amber',
    motivoBox: 'border-signal-amber-border bg-signal-amber-soft text-signal-amber',
    barraSuperior: 'bg-safety-stripe',
  },
  ROJO: {
    etiqueta: 'NO APTO — DOCUMENTACIÓN VENCIDA / FALTANTE / OBSERVADA',
    codigoPlanta: 'Acceso restringido',
    icon: ShieldAlert,
    marcoExterno: 'border-signal-red-border bg-signal-red-soft',
    emblema: 'bg-signal-red text-white',
    textoEstado: 'text-signal-red',
    motivoBox: 'border-signal-red-border bg-signal-red-soft text-signal-red',
    barraSuperior: 'bg-safety-stripe',
  },
};

interface TarjetaSemaforoProps {
  semaforo: EstadoVerificado;
  motivo?: string | null;
}

export function TarjetaSemaforo({ semaforo, motivo }: TarjetaSemaforoProps) {
  const config = CONFIG_SEMAFORO[semaforo];
  const Icono = config.icon;

  return (
    <section
      className="overflow-hidden rounded-xl border border-border bg-card shadow-xs"
      data-testid="tarjeta-semaforo"
    >
      <div className={`h-1.5 w-full ${config.barraSuperior}`} aria-hidden="true" />
      <div className="flex items-center justify-between border-b border-border bg-mining-950 px-4 py-2.5 text-white">
        <h2 className="font-display text-xs font-semibold text-stone-200">
          Mi estado de aptitud
        </h2>
        <span className="font-mono text-[11px] text-copper-400">
          {config.codigoPlanta}
        </span>
      </div>

      <div className="flex flex-col items-center px-6 py-6 text-center">
        <div
          className={`flex size-26 items-center justify-center rounded-2xl border-2 p-2.5 ${config.marcoExterno}`}
        >
          <div
            className={`flex size-full items-center justify-center rounded-xl ${config.emblema}`}
          >
            <Icono size={42} strokeWidth={2} aria-hidden="true" />
          </div>
        </div>

        <p
          className={`font-display mt-4 max-w-xs text-base font-bold leading-snug tracking-tight ${config.textoEstado}`}
        >
          {config.etiqueta}
        </p>

        {motivo && (
          <p
            className={`mt-3 rounded-md border px-3.5 py-2 text-xs font-medium leading-relaxed ${config.motivoBox}`}
          >
            {motivo}
          </p>
        )}
      </div>
    </section>
  );
}
