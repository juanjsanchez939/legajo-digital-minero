import { AlertTriangle, WifiOff } from 'lucide-react';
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
        className="flex items-center justify-center gap-2 bg-signal-red px-4 py-2 text-center text-xs font-medium text-white animate-fade-up sm:text-sm"
      >
        <AlertTriangle
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0"
        />
        <span>{errorFecha}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 border-b border-signal-amber-border bg-signal-amber-soft px-4 py-2 text-center text-xs font-medium text-signal-amber animate-fade-up sm:text-sm"
    >
      <span className="inline-flex items-center gap-1.5">
        <WifiOff
          size={15}
          strokeWidth={1.75}
          aria-hidden="true"
          className="shrink-0"
        />
        <span>Sin conexión — modo solo lectura</span>
      </span>
      {ultimaSync && (
        <span className="tabular-nums opacity-90">
          · Última sync: {formatearHora(ultimaSync)}
        </span>
      )}
    </div>
  );
}
