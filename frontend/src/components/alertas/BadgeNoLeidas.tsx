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
        'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-signal-red px-1.5 text-[11px] font-bold text-white tabular-nums ring-2 ring-white',
        className
      )}
    >
      {cantidad}
    </span>
  );
}
