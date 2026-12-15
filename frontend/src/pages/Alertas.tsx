import { Bell, CheckCheck } from 'lucide-react';
import { useAlertas } from '@/hooks/useAlertas';
import { useOffline } from '@/contexts/OfflineContext';
import { TarjetaAlerta } from '@/components/alertas/TarjetaAlerta';
import { BadgeNoLeidas } from '@/components/alertas/BadgeNoLeidas';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';

export default function Alertas() {
  const { alertas, sinLeer, loading, error, marcarLeida, marcarTodasLeidas } =
    useAlertas();
  const { isOffline } = useOffline();

  const ordenadas = [...alertas].sort((a, b) => {
    const aSinLeer = a.fechaLeida ? 1 : 0;
    const bSinLeer = b.fechaLeida ? 1 : 0;
    if (aSinLeer !== bSinLeer) return aSinLeer - bSinLeer;
    return b.fechaEnvio.localeCompare(a.fechaEnvio);
  });

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-12 w-52 rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <AlertBanner variant="error" title="No se pudieron cargar las alertas">
        {error}
      </AlertBanner>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={Bell}
        title="Mis alertas"
        subtitle="Avisos de vencimientos, observaciones de RRHH y novedades."
        actions={
          <div className="flex items-center gap-2">
            <BadgeNoLeidas cantidad={sinLeer} />
            {sinLeer > 0 && (
              <Button
                variant="outline"
                size="sm"
                disabled={isOffline}
                onClick={() => void marcarTodasLeidas()}
              >
                <CheckCheck size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Marcar todas como leídas</span>
              </Button>
            )}
          </div>
        }
      />

      {ordenadas.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No hay alertas todavía."
          description="Te avisaremos con 15, 7, 3 y 0 días de anticipación cuando un certificado esté por vencer."
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {ordenadas.map((alerta) => (
            <TarjetaAlerta
              key={alerta.idAlerta}
              alerta={alerta}
              offline={isOffline}
              onMarcarLeida={(id) => void marcarLeida(id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
