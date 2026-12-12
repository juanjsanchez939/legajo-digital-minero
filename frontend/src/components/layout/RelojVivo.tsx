import { useEffect, useState } from 'react';

interface RelojVivoProps {
  className?: string;
}

/** Reloj en hora de San Juan que se actualiza cada segundo. */
export function RelojVivo({ className }: RelojVivoProps) {
  const [ahora, setAhora] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setAhora(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <span className={className}>
      {ahora.toLocaleTimeString('es-AR', {
        timeZone: 'America/Argentina/San_Juan',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })}
    </span>
  );
}
