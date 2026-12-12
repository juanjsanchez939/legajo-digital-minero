interface BadgeNoLeidasProps {
  cantidad: number;
  className?: string;
}

export function BadgeNoLeidas({ cantidad, className = '' }: BadgeNoLeidasProps) {
  if (cantidad <= 0) return null;

  return (
    <span
      data-testid="badge-no-leidas"
      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white ${className}`}
    >
      {cantidad}
    </span>
  );
}
