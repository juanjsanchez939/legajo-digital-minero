import { useEffect, useState } from 'react';

interface RelojVivoProps {
  className?: string;
  /** Muestra también la fecha (dd/MM/yyyy) antes de la hora. */
  conFecha?: boolean;
}

/** Reloj en hora de San Juan que se actualiza cada segundo. */
export function RelojVivo({ className, conFecha = false }: RelojVivoProps) {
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
    <span className={className}>
      {fecha ? `${fecha} ${hora}` : hora}
    </span>
  );
}
