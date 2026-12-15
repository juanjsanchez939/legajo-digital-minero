import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface RelojVivoProps {
  className?: string;
  /** Muestra también la fecha (dd/MM/yyyy) antes de la hora. */
  conFecha?: boolean;
  /** Muestra un indicador luminoso sutil de reloj en vivo. */
  conPulso?: boolean;
}

/** Reloj en hora de San Juan que se actualiza cada segundo. */
export function RelojVivo({
  className,
  conFecha = false,
  conPulso = false,
}: RelojVivoProps) {
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fecha = conFecha
    ? ahora.toLocaleDateString('es-AR', {
        timeZone: 'America/Argentina/San_Juan',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : null;
  const hora = ahora.toLocaleTimeString('es-AR', {
    timeZone: 'America/Argentina/San_Juan',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <span className={cn('inline-flex items-center gap-1.5 tabular-nums', className)}>
      {conPulso && (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-emerald-400 animate-pulse-soft"
        />
      )}
      <span>{fecha ? `${fecha} ${hora}` : hora}</span>
    </span>
  );
}
