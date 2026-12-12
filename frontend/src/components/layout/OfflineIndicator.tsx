import { useOffline } from '@/contexts/OfflineContext';

function formatearHora(iso: string): string {
  return new Date(iso).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/San_Juan',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OfflineIndicator() {
  const { isOffline, ultimaSync, errorFecha } = useOffline();

  if (!isOffline) return null;

  if (errorFecha) {
    return (
      <div
        role="alert"
        className="bg-red-600 px-4 py-2 text-center text-sm font-medium text-white"
      >
        {errorFecha}
      </div>
    );
  }

  return (
    <div className="bg-amber-500 px-4 py-2 text-center text-sm font-medium text-white">
      Sin conexión — modo solo lectura
      {ultimaSync && (
        <span className="ml-1 opacity-90">
          · Última sync: {formatearHora(ultimaSync)}
        </span>
      )}
    </div>
  );
}
