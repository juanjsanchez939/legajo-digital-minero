import {
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { PadronMetricas } from '@/types';

export type FiltroTarjetaKpi = 'todos' | 'verde' | 'amarillo' | 'rojo';

interface TarjetasPadronProps {
  metricas: PadronMetricas;
  filtroActivo?: string;
  onSeleccionarFiltro?: (filtro: FiltroTarjetaKpi) => void;
}

interface KpiCardConfig {
  id: FiltroTarjetaKpi;
  testid: string;
  etiqueta: string;
  subtitulo: string;
  valor: number;
  icon: LucideIcon;
  iconoBg: string;
  valorClase: string;
  ringActivo: string;
}

const RADIO = 38;
const CIRCUNFERENCIA = 2 * Math.PI * RADIO;

export function TarjetasPadron({
  metricas,
  filtroActivo,
  onSeleccionarFiltro,
}: TarjetasPadronProps) {
  const total = Math.max(0, metricas.total);
  const porcentajeAptos =
    total > 0 ? Math.round((metricas.totalVerde / total) * 100) : 0;
  const pctVerde = total > 0 ? (metricas.totalVerde / total) * 100 : 0;
  const pctAmarillo = total > 0 ? (metricas.totalAmarillo / total) * 100 : 0;
  const pctRojo = total > 0 ? (metricas.totalRojo / total) * 100 : 0;
  const dashOffset = CIRCUNFERENCIA * (1 - porcentajeAptos / 100);

  const colorAnillo =
    porcentajeAptos >= 80
      ? '#22c55e'
      : porcentajeAptos >= 50
        ? '#f59e0b'
        : '#ef4444';

  const tarjetas: KpiCardConfig[] = [
    {
      id: 'todos',
      testid: 'tarjeta-total',
      etiqueta: 'Total dotación',
      subtitulo: 'Padrón activo e histórico',
      valor: metricas.total,
      icon: Users,
      iconoBg: 'border border-copper-400/35 bg-copper-50 text-copper-600',
      valorClase: 'text-foreground',
      ringActivo: 'border-copper-500 ring-2 ring-copper-500/15',
    },
    {
      id: 'verde',
      testid: 'tarjeta-verde',
      etiqueta: 'Aptos (Verde)',
      subtitulo: 'Documentación 100% vigente',
      valor: metricas.totalVerde,
      icon: ShieldCheck,
      iconoBg: 'bg-signal-green-soft text-signal-green',
      valorClase: 'text-signal-green',
      ringActivo: 'border-signal-green ring-2 ring-signal-green/15',
    },
    {
      id: 'amarillo',
      testid: 'tarjeta-amarillo',
      etiqueta: 'En atención (Amarillo)',
      subtitulo: 'Próximos o en revisión',
      valor: metricas.totalAmarillo,
      icon: AlertTriangle,
      iconoBg: 'bg-signal-amber-soft text-signal-amber',
      valorClase: 'text-signal-amber',
      ringActivo: 'border-signal-amber ring-2 ring-signal-amber/15',
    },
    {
      id: 'rojo',
      testid: 'tarjeta-rojo',
      etiqueta: 'No aptos (Rojo)',
      subtitulo: 'Vencidos, faltantes o baja',
      valor: metricas.totalRojo,
      icon: ShieldAlert,
      iconoBg: 'bg-signal-red-soft text-signal-red',
      valorClase: 'text-signal-red',
      ringActivo: 'border-signal-red ring-2 ring-signal-red/15',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[410px_1fr]">
      {/* Bento Hero: Índice de Aptitud de Dotación */}
      <div className="bg-console-grid relative overflow-hidden rounded-xl border border-mining-800 bg-mining-950 text-white shadow-sm">
        <div className="bg-safety-stripe h-1 w-full" aria-hidden="true" />
        <div className="flex items-center gap-5 p-5">
          <div className="relative flex size-24 shrink-0 items-center justify-center">
            <svg
              width="96"
              height="96"
              viewBox="0 0 96 96"
              aria-hidden="true"
              className="-rotate-90"
            >
              <circle
                cx="48"
                cy="48"
                r={RADIO}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="9"
              />
              <circle
                cx="48"
                cy="48"
                r={RADIO}
                fill="none"
                stroke={colorAnillo}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={CIRCUNFERENCIA}
                strokeDashoffset={dashOffset}
                className="transition-ring"
              />
            </svg>
            <span className="absolute font-mono text-lg font-bold text-white tabular-nums">
              {porcentajeAptos}%
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <p className="font-mono text-xs font-medium text-copper-400">
              Índice de aptitud operativa
            </p>
            <p className="font-display text-2xl font-bold leading-none tracking-tight text-white tabular-nums">
              {porcentajeAptos}% Habilitados
            </p>
            <p className="text-xs leading-relaxed text-stone-300 tabular-nums">
              {metricas.totalVerde} de {metricas.total} trabajadores listos para
              operar
            </p>

            {/* Barra segmentada proporcional */}
            <div
              className="flex h-2 w-full overflow-hidden rounded-sm bg-white/10"
              aria-hidden="true"
            >
              {pctVerde > 0 && (
                <div
                  style={{ width: `${pctVerde}%` }}
                  className="h-full bg-emerald-400 transition-all duration-500"
                />
              )}
              {pctAmarillo > 0 && (
                <div
                  style={{ width: `${pctAmarillo}%` }}
                  className="h-full bg-amber-400 transition-all duration-500"
                />
              )}
              {pctRojo > 0 && (
                <div
                  style={{ width: `${pctRojo}%` }}
                  className="h-full bg-rose-500 transition-all duration-500"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Grid 2x2 de KPIs interactivos */}
      <div className="grid grid-cols-2 gap-3">
        {tarjetas.map((t) => {
          const Icono = t.icon;
          const esActivo = filtroActivo === t.id;
          const clickable = Boolean(onSeleccionarFiltro);

          return (
            <div
              key={t.testid}
              data-testid={t.testid}
              onClick={clickable ? () => onSeleccionarFiltro?.(t.id) : undefined}
              className={cn(
                'flex flex-col justify-between rounded-xl border border-border bg-card p-4 transition-colors duration-150',
                clickable &&
                  'cursor-pointer hover:border-copper-500/45',
                esActivo && t.ringActivo
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  {t.etiqueta}
                </p>
                <div
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-lg',
                    t.iconoBg
                  )}
                  aria-hidden="true"
                >
                  <Icono size={16} strokeWidth={1.75} />
                </div>
              </div>

              <div className="mt-2">
                <p
                  className={cn(
                    'font-display text-2xl font-bold leading-none tracking-tight tabular-nums',
                    t.valorClase
                  )}
                >
                  {t.valor}
                </p>
                {t.testid === 'tarjeta-rojo' && metricas.totalInactivos > 0 ? (
                  <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
                    ({metricas.totalInactivos} inactivos)
                  </p>
                ) : (
                  <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
                    {t.subtitulo}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
