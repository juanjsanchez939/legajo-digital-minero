import * as React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type AlertBannerVariant = 'info' | 'success' | 'warning' | 'error';

interface VariantConfig {
  icon: LucideIcon;
  container: string;
  iconColor: string;
  role: 'status' | 'alert';
}

const VARIANT_MAP: Record<AlertBannerVariant, VariantConfig> = {
  info: {
    icon: Info,
    container:
      'border-mining-100 border-l-mining-700 bg-mining-50 text-mining-950',
    iconColor: 'text-mining-700',
    role: 'status',
  },
  success: {
    icon: CheckCircle2,
    container:
      'border-signal-green-border border-l-signal-green bg-signal-green-soft text-slate-900',
    iconColor: 'text-signal-green',
    role: 'status',
  },
  warning: {
    icon: AlertTriangle,
    container:
      'border-signal-amber-border border-l-signal-amber bg-signal-amber-soft text-slate-900',
    iconColor: 'text-signal-amber',
    role: 'alert',
  },
  error: {
    icon: AlertCircle,
    container:
      'border-signal-red-border border-l-signal-red bg-signal-red-soft text-slate-900',
    iconColor: 'text-signal-red',
    role: 'alert',
  },
};

export interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function AlertBanner({
  variant = 'info',
  title,
  children,
  className,
}: AlertBannerProps) {
  const config = VARIANT_MAP[variant];
  const Icon = config.icon;

  return (
    <div
      role={config.role}
      data-slot="alert-banner"
      data-variant={variant}
      className={cn(
        'flex items-start gap-3 rounded-lg border border-l-4 px-3.5 py-3 text-sm',
        config.container,
        className
      )}
    >
      <Icon
        size={18}
        strokeWidth={1.75}
        aria-hidden="true"
        className={cn('mt-0.5 shrink-0', config.iconColor)}
      />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className="font-semibold leading-snug">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
