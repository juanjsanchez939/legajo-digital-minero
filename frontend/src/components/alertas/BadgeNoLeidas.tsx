import { cn } from '@/lib/utils';

interface BadgeNoLeidasProps {
  cantidad: number;
  className?: string;
}

export function BadgeNoLeidas({
  cantidad,
  className = '',
}: BadgeNoLeidasProps) {
  if (cantidad <= 0) return null;

  return (
    <span
      data-testid="badge-no-leidas"
      aria-label={`${cantidad} alertas sin leer`}
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-signal-red px-1.5 font-mono text-[11px] font-semibold text-white tabular-nums ring-2 ring-card',
        className
      )}
    >
      {cantidad}
    </span>
  );
}
