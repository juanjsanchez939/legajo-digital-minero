import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type StatusBadgeVariant =
  | 'VERDE'
  | 'AMARILLO'
  | 'ROJO'
  | 'VIGENTE'
  | 'PROXIMO'
  | 'VENCIDO'
  | 'FALTANTE'
  | 'VALIDADO'
  | 'PENDIENTE'
  | 'OBSERVADO'
  | 'ACTIVO'
  | 'INACTIVO';

type Tono = 'green' | 'amber' | 'red' | 'neutral';

interface StatusConfig {
  label: string;
  tono: Tono;
  icon: LucideIcon;
}

const STATUS_MAP: Record<StatusBadgeVariant, StatusConfig> = {
  VERDE: { label: 'Apto', tono: 'green', icon: ShieldCheck },
  AMARILLO: { label: 'Atención', tono: 'amber', icon: AlertTriangle },
  ROJO: { label: 'No apto', tono: 'red', icon: ShieldAlert },
  VIGENTE: { label: 'Vigente', tono: 'green', icon: CheckCircle2 },
  PROXIMO: { label: 'Próximo a vencer', tono: 'amber', icon: Clock },
  VENCIDO: { label: 'Vencido', tono: 'red', icon: XCircle },
  FALTANTE: { label: 'Faltante', tono: 'red', icon: FileWarning },
  VALIDADO: { label: 'Validado', tono: 'green', icon: CheckCircle2 },
  PENDIENTE: { label: 'Pendiente', tono: 'amber', icon: Clock },
  OBSERVADO: { label: 'Observado', tono: 'red', icon: AlertTriangle },
  ACTIVO: { label: 'Activo', tono: 'green', icon: CheckCircle2 },
  INACTIVO: { label: 'Inactivo', tono: 'neutral', icon: Ban },
};

const TONO_CLASES: Record<Tono, string> = {
  green: 'border-signal-green-border bg-signal-green-soft text-signal-green',
  amber: 'border-signal-amber-border bg-signal-amber-soft text-signal-amber',
  red: 'border-signal-red-border bg-signal-red-soft text-signal-red',
  neutral: 'border-border bg-muted text-muted-foreground',
};

const PUNTO_CLASES: Record<Tono, string> = {
  green: 'bg-signal-green',
  amber: 'bg-signal-amber',
  red: 'bg-signal-red',
  neutral: 'bg-muted-foreground',
};

export interface StatusBadgeProps {
  status: StatusBadgeVariant;
  label?: string;
  pulse?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function StatusBadge({
  status,
  label,
  pulse = false,
  size = 'md',
  className,
}: StatusBadgeProps) {
  const config = STATUS_MAP[status];
  const Icon = config.icon;
  const texto = label ?? config.label;

  return (
    <span
      data-slot="status-badge"
      data-status={status}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs',
        TONO_CLASES[config.tono],
        className
      )}
    >
      {pulse && (
        <span
          aria-hidden="true"
          className={cn(
            'size-1.5 rounded-full animate-pulse-soft',
            PUNTO_CLASES[config.tono]
          )}
        />
      )}
      <Icon
        size={size === 'sm' ? 12 : 13}
        strokeWidth={1.75}
        aria-hidden="true"
        className="shrink-0"
      />
      <span>{texto}</span>
    </span>
  );
}
