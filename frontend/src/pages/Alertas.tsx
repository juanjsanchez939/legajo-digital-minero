import { useAlertas } from '@/hooks/useAlertas';
import { useOffline } from '@/contexts/OfflineContext';
import { TarjetaAlerta } from '@/components/alertas/TarjetaAlerta';
import { BadgeNoLeidas } from '@/components/alertas/BadgeNoLeidas';
import { Button } from '@/components/ui/button';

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
    return <p className="p-6 text-center text-sm text-slate-500">Cargando…</p>;
  }

  if (error) {
    return (
      <p role="alert" className="p-6 text-center text-sm text-red-600">
        {error}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-[#0f2e5a]">
          Mis alertas
          <BadgeNoLeidas cantidad={sinLeer} />
        </h2>
        {sinLeer > 0 && (
          <Button
            variant="outline"
            size="sm"
            disabled={isOffline}
            onClick={() => void marcarTodasLeidas()}
          >
            Marcar todas como leídas
          </Button>
        )}
      </div>

      {ordenadas.length === 0 ? (
        <p className="rounded-lg bg-white p-6 text-center text-sm text-slate-500 shadow">
          No hay alertas todavía.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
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
