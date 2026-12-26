import { Bell, Check, Info, Mail, type LucideIcon } from 'lucide-react';
import type { Alerta } from '@/types';
import { Button } from '@/components/ui/button';
import { formatearFechaHora } from '@/lib/utils';

interface TarjetaAlertaProps {
  alerta: Alerta;
  offline?: boolean;
  onMarcarLeida: (idAlerta: number) => void;
}

const TIPO_CONFIG: Record<Alerta['tipo'], { etiqueta: string; icon: LucideIcon }> = {
  PUSH: { etiqueta: 'Notificación', icon: Bell },
  EMAIL: { etiqueta: 'Correo', icon: Mail },
  DASHBOARD: { etiqueta: 'Aviso', icon: Info },
};

export function TarjetaAlerta({
  alerta,
  offline = false,
  onMarcarLeida,
}: TarjetaAlertaProps) {
  const sinLeer = !alerta.fechaLeida;
  const tipo = TIPO_CONFIG[alerta.tipo];
  const Icono = tipo.icon;

  return (
    <li
      data-testid="tarjeta-alerta"
      className={`rounded-lg border p-4 transition-colors ${
        sinLeer
          ? 'border-border border-l-4 border-l-copper-500 bg-card'
          : 'border-border/70 bg-card/70'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md ${
              sinLeer
                ? 'border border-copper-400/35 bg-copper-50 text-copper-600'
                : 'bg-muted text-muted-foreground'
            }`}
            aria-hidden="true"
          >
            <Icono size={15} strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <p
              className={`text-sm leading-snug ${
                sinLeer
                  ? 'font-semibold text-foreground'
                  : 'font-medium text-muted-foreground'
              }`}
            >
              {alerta.mensaje}
            </p>
            <p className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
              {formatearFechaHora(alerta.fechaEnvio)} · {tipo.etiqueta}
              {alerta.documentoNombre ? ` · ${alerta.documentoNombre}` : ''}
            </p>
          </div>
        </div>

        {sinLeer && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={offline}
            onClick={() => onMarcarLeida(alerta.idAlerta)}
            className="shrink-0"
          >
            <Check size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Marcar como leída</span>
          </Button>
        )}
      </div>
    </li>
  );
}
