import { Link } from 'react-router-dom';
import { useDashboard } from '@/hooks/useDashboard';
import { useOffline } from '@/contexts/OfflineContext';
import { TarjetaSemaforo } from '@/components/dashboard/TarjetaSemaforo';
import { ContadoresRapidos } from '@/components/dashboard/ContadoresRapidos';
import { ListaPrioritaria } from '@/components/dashboard/ListaPrioritaria';
import { ResumenDocumental } from '@/components/dashboard/ResumenDocumental';
import { RelojVivo } from '@/components/layout/RelojVivo';
import { formatearFechaHora } from '@/lib/utils';

export default function Dashboard() {
  const { dashboard, tiposDocumento, loading, error } = useDashboard();
  const { isOffline, ultimaSync } = useOffline();

  if (loading) {
    return <p className="p-6 text-center text-slate-500">Cargando…</p>;
  }

  if (error) {
    return (
      <p role="alert" className="p-6 text-center text-sm text-red-600">
        {error}
      </p>
    );
  }

  if (!dashboard) {
    return null;
  }

  const syncIso = isOffline
    ? (ultimaSync ?? dashboard.fechaSincronizacionUtc)
    : dashboard.fechaSincronizacionUtc;

  return (
    <div className="flex flex-col">
      {/* Barra de conexión + reloj vivo anti-captura */}
      <div
        className="mb-3 flex items-center justify-between rounded-md bg-white px-3 py-2 text-xs text-slate-600 shadow-sm"
        data-testid="barra-estado"
      >
        <span className="font-medium">
          {isOffline ? '🟠 Modo Offline' : '🟢 En línea'}
        </span>
        <RelojVivo conFecha className="font-mono" />
      </div>

      <TarjetaSemaforo semaforo={dashboard.semaforo} motivo={dashboard.motivo} />

      <ContadoresRapidos
        vigentes={dashboard.vigentes}
        proximosRevision={dashboard.proximos + dashboard.pendientes}
        vencidosFaltantes={dashboard.vencidos + dashboard.faltantes}
      />

      <p className="mt-3 text-center text-xs text-slate-500">
        Última sincronización: {formatearFechaHora(syncIso)}
      </p>

      <Link
        to="/documentos"
        className="mt-3 rounded-md bg-[#0f2e5a] px-4 py-3 text-center text-sm font-semibold text-white shadow hover:bg-[#164082]"
      >
        Cargar nuevo documento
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
