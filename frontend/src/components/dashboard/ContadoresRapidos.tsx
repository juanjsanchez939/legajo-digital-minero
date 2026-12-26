import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

interface ContadoresRapidosProps {
  vigentes: number;
  proximosRevision: number;
  vencidosFaltantes: number;
}

export function ContadoresRapidos({
  vigentes,
  proximosRevision,
  vencidosFaltantes,
}: ContadoresRapidosProps) {
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
      <div
        className="flex flex-col items-center rounded-lg border border-border border-t-3 border-t-signal-green bg-card p-3 text-center"
        data-testid="contador-vigentes"
      >
        <CheckCircle2
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mb-1 text-signal-green"
        />
        <div className="font-display text-2xl font-bold text-signal-green tabular-nums">
          {vigentes}
        </div>
        <div className="mt-0.5 text-[11px] font-medium leading-tight text-muted-foreground sm:text-xs">
          Vigentes
        </div>
      </div>

      <div
        className="flex flex-col items-center rounded-lg border border-border border-t-3 border-t-signal-amber bg-card p-3 text-center"
        data-testid="contador-proximos"
      >
        <Clock
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mb-1 text-signal-amber"
        />
        <div className="font-display text-2xl font-bold text-signal-amber tabular-nums">
          {proximosRevision}
        </div>
        <div className="mt-0.5 text-[11px] font-medium leading-tight text-muted-foreground sm:text-xs">
          Próximos / En revisión
        </div>
      </div>

      <div
        className="flex flex-col items-center rounded-lg border border-border border-t-3 border-t-signal-red bg-card p-3 text-center"
        data-testid="contador-vencidos"
      >
        <AlertTriangle
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="mb-1 text-signal-red"
        />
        <div className="font-display text-2xl font-bold text-signal-red tabular-nums">
          {vencidosFaltantes}
        </div>
        <div className="mt-0.5 text-[11px] font-medium leading-tight text-muted-foreground sm:text-xs">
          Vencidos / Faltantes
        </div>
      </div>
    </div>
  );
}
