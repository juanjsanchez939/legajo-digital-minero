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
    icon: LucideIcon;
    anilloExterno: string;
    circulo: string;
    textoEstado: string;
    motivoBox: string;
  }
> = {
  VERDE: {
    etiqueta: 'APTO — VIGENTE',
    icon: CheckCircle2,
    anilloExterno: 'bg-signal-green-soft ring-signal-green-border',
    circulo: 'bg-signal-green text-white shadow-[0_12px_28px_rgba(21,128,61,0.3)]',
    textoEstado: 'text-signal-green',
    motivoBox: 'border-signal-green-border bg-signal-green-soft text-signal-green',
  },
  AMARILLO: {
    etiqueta: 'ATENCIÓN — PRÓXIMO A VENCER / EN REVISIÓN',
    icon: AlertTriangle,
    anilloExterno: 'bg-signal-amber-soft ring-signal-amber-border',
    circulo: 'bg-signal-amber text-white shadow-[0_12px_28px_rgba(180,83,9,0.28)]',
    textoEstado: 'text-signal-amber',
    motivoBox: 'border-signal-amber-border bg-signal-amber-soft text-signal-amber',
  },
  ROJO: {
    etiqueta: 'NO APTO — DOCUMENTACIÓN VENCIDA / FALTANTE / OBSERVADA',
    icon: ShieldAlert,
    anilloExterno: 'bg-signal-red-soft ring-signal-red-border',
    circulo: 'bg-signal-red text-white shadow-[0_12px_28px_rgba(185,28,28,0.28)]',
    textoEstado: 'text-signal-red',
    motivoBox: 'border-signal-red-border bg-signal-red-soft text-signal-red',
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
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
      data-testid="tarjeta-semaforo"
    >
      <div className="bg-mining-900 px-5 py-2.5 text-center">
        <h2 className="text-xs font-semibold tracking-wider text-blue-100 uppercase">
          Mi estado de aptitud
        </h2>
      </div>

      <div className="flex flex-col items-center px-6 py-6 text-center">
        <div
          className={`flex size-28 items-center justify-center rounded-full ring-4 ${config.anilloExterno}`}
        >
          <div
            className={`flex size-22 items-center justify-center rounded-full ${config.circulo}`}
          >
            <Icono size={44} strokeWidth={2} aria-hidden="true" />
          </div>
        </div>

        <p
          className={`mt-4 max-w-xs text-base font-extrabold leading-snug tracking-tight ${config.textoEstado}`}
        >
          {config.etiqueta}
        </p>

        {motivo && (
          <p
            className={`mt-3 rounded-lg border px-3.5 py-2 text-xs font-medium leading-relaxed ${config.motivoBox}`}
          >
            {motivo}
          </p>
        )}
      </div>
    </section>
  );
}
