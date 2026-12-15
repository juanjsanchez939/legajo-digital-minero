import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { PadronMetricas } from '@/types';

interface TarjetasPadronProps {
  metricas: PadronMetricas;
}

interface KpiCardConfig {
  testid: string;
  etiqueta: string;
  valor: number;
  icon: LucideIcon;
  borde: string;
  iconoBg: string;
  valorClase: string;
}

export function TarjetasPadron({ metricas }: TarjetasPadronProps) {
  const tarjetas: KpiCardConfig[] = [
    {
      testid: 'tarjeta-total',
      etiqueta: 'Total',
      valor: metricas.total,
      icon: Users,
      borde: 'border-t-mining-900',
      iconoBg: 'bg-mining-50 text-mining-900',
      valorClase: 'text-foreground',
    },
    {
      testid: 'tarjeta-verde',
      etiqueta: 'Aptos (Verde)',
      valor: metricas.totalVerde,
      icon: ShieldCheck,
      borde: 'border-t-signal-green',
      iconoBg: 'bg-signal-green-soft text-signal-green',
      valorClase: 'text-signal-green',
    },
    {
      testid: 'tarjeta-amarillo',
      etiqueta: 'En atención (Amarillo)',
      valor: metricas.totalAmarillo,
      icon: AlertTriangle,
      borde: 'border-t-signal-amber',
      iconoBg: 'bg-signal-amber-soft text-signal-amber',
      valorClase: 'text-signal-amber',
    },
    {
      testid: 'tarjeta-rojo',
      etiqueta: 'No aptos (Rojo)',
      valor: metricas.totalRojo,
      icon: ShieldAlert,
      borde: 'border-t-signal-red',
      iconoBg: 'bg-signal-red-soft text-signal-red',
      valorClase: 'text-signal-red',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tarjetas.map((t) => {
        const Icono = t.icon;
        return (
          <div
            key={t.testid}
            data-testid={t.testid}
            className={`rounded-xl border border-border border-t-3 bg-card p-4 shadow-2xs ${t.borde}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {t.etiqueta}
                </p>
                <p
                  className={`mt-1 text-2xl font-bold tracking-tight tabular-nums ${t.valorClase}`}
                >
                  {t.valor}
                </p>
              </div>
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${t.iconoBg}`}
                aria-hidden="true"
              >
                <Icono size={18} strokeWidth={1.75} />
              </div>
            </div>
            {t.testid === 'tarjeta-rojo' && metricas.totalInactivos > 0 && (
              <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                ({metricas.totalInactivos} inactivos)
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
