import type { Alerta } from '@/types';
import { formatearFechaHora } from '@/lib/utils';

interface TarjetaAlertaProps {
  alerta: Alerta;
  offline?: boolean;
  onMarcarLeida: (idAlerta: number) => void;
}

const ETIQUETA_TIPO: Record<Alerta['tipo'], string> = {
  PUSH: 'Notificación',
  EMAIL: 'Correo',
  DASHBOARD: 'Aviso',
};

export function TarjetaAlerta({ alerta, offline = false, onMarcarLeida }: TarjetaAlertaProps) {
  const sinLeer = !alerta.fechaLeida;

  return (
    <li
      data-testid="tarjeta-alerta"
      className={`rounded-lg p-3 shadow ${
        sinLeer ? 'border-l-4 border-[#0f2e5a] bg-white' : 'bg-white/70'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={`text-sm ${sinLeer ? 'font-semibold' : 'font-medium text-slate-600'}`}>
            {alerta.mensaje}
          </p>
          <p className="mt-0.5 text-xs text-slate-400">
            {formatearFechaHora(alerta.fechaEnvio)} · {ETIQUETA_TIPO[alerta.tipo]}
            {alerta.documentoNombre ? ` · ${alerta.documentoNombre}` : ''}
          </p>
        </div>
        {sinLeer && (
          <button
            type="button"
            disabled={offline}
            onClick={() => onMarcarLeida(alerta.idAlerta)}
            className="shrink-0 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
          >
            Marcar como leída
          </button>
        )}
      </div>
    </li>
  );
}
