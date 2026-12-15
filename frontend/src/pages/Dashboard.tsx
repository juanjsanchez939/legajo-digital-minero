import { Link } from 'react-router-dom';
import { RefreshCw, Upload, Wifi, WifiOff } from 'lucide-react';
import { useDashboard } from '@/hooks/useDashboard';
import { useOffline } from '@/contexts/OfflineContext';
import { TarjetaSemaforo } from '@/components/dashboard/TarjetaSemaforo';
import { ContadoresRapidos } from '@/components/dashboard/ContadoresRapidos';
import { ListaPrioritaria } from '@/components/dashboard/ListaPrioritaria';
import { ResumenDocumental } from '@/components/dashboard/ResumenDocumental';
import { RelojVivo } from '@/components/layout/RelojVivo';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Skeleton } from '@/components/ui/skeleton';
import { formatearFechaHora } from '@/lib/utils';

export default function Dashboard() {
  const { dashboard, tiposDocumento, loading, error } = useDashboard();
  const { isOffline, ultimaSync } = useOffline();

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
        <div className="grid grid-cols-3 gap-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <AlertBanner variant="error" title="No se pudo cargar tu dashboard">
        {error}
      </AlertBanner>
    );
  }

  if (!dashboard) {
    return null;
  }

  const syncIso = isOffline
    ? (ultimaSync ?? dashboard.fechaSincronizacionUtc)
    : dashboard.fechaSincronizacionUtc;

  return (
    <div className="flex flex-col gap-4">
      {/* Barra de conexión + reloj vivo anti-captura */}
      <div
        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs shadow-2xs"
        data-testid="barra-estado"
      >
        <span
          className={`inline-flex items-center gap-1.5 font-semibold ${
            isOffline ? 'text-signal-amber' : 'text-signal-green'
          }`}
        >
          {isOffline ? (
            <>
              <WifiOff size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Modo Offline</span>
            </>
          ) : (
            <>
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-signal-green animate-pulse-soft"
              />
              <Wifi size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>En línea</span>
            </>
          )}
        </span>
        <RelojVivo
          conFecha
          className="font-mono text-xs font-medium text-muted-foreground"
        />
      </div>

      <TarjetaSemaforo
        semaforo={dashboard.semaforo}
        motivo={dashboard.motivo}
      />

      <ContadoresRapidos
        vigentes={dashboard.vigentes}
        proximosRevision={dashboard.proximos + dashboard.pendientes}
        vencidosFaltantes={dashboard.vencidos + dashboard.faltantes}
      />

      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground tabular-nums">
        <RefreshCw size={12} strokeWidth={1.75} aria-hidden="true" />
        <span>Última sincronización: {formatearFechaHora(syncIso)}</span>
      </p>

      <Link
        to="/documentos"
        className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-all duration-150 hover:bg-mining-800 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none active:scale-[0.98]"
      >
        <Upload size={17} strokeWidth={1.75} aria-hidden="true" />
        <span>Cargar nuevo documento</span>
      </Link>

      <ListaPrioritaria
        documentos={dashboard.documentos}
        documentosFaltantes={dashboard.documentosFaltantes}
      />

      <ResumenDocumental
        tiposDocumento={tiposDocumento}
        documentos={dashboard.documentos}
      />
    </div>
  );
}
