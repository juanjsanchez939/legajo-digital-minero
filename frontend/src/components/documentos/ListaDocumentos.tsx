import type { Documento, EstadoDocumento, EstadoRevision } from '@/types';
import { formatearFecha } from '@/lib/utils';

interface ListaDocumentosProps {
  documentos: Documento[];
  isOffline: boolean;
  onVer: (documento: Documento) => void;
  onRenovar: (documento: Documento) => void;
  onEliminar: (documento: Documento) => void;
}

const BADGE_ESTADO: Record<EstadoDocumento, { etiqueta: string; clase: string }> = {
  VIGENTE: { etiqueta: 'Vigente', clase: 'bg-green-100 text-green-700' },
  PROXIMO: { etiqueta: 'Próximo', clase: 'bg-amber-100 text-amber-700' },
  VENCIDO: { etiqueta: 'Vencido', clase: 'bg-red-100 text-red-700' },
};

const BADGE_REVISION: Record<
  EstadoRevision,
  { etiqueta: string; clase: string } | null
> = {
  VALIDADO: null,
  PENDIENTE: { etiqueta: 'En revisión', clase: 'bg-amber-100 text-amber-700' },
  OBSERVADO: { etiqueta: 'Observado', clase: 'bg-red-100 text-red-700' },
};

const CLASE_BOTON =
  'rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100';

export function ListaDocumentos({
  documentos,
  isOffline,
  onVer,
  onRenovar,
  onEliminar,
}: ListaDocumentosProps) {
  if (documentos.length === 0) {
    return (
      <p className="rounded-lg bg-white p-4 text-center text-sm text-slate-500 shadow">
        Todavía no cargaste documentos.
      </p>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {documentos.map((documento) => {
        const badgeEstado = BADGE_ESTADO[documento.estado];
        const badgeRevision = BADGE_REVISION[documento.estadoRevision];

        return (
          <li
            key={documento.idDocumento}
            className="flex items-center justify-between gap-2 rounded-lg bg-white p-3 shadow"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{documento.tipoNombre}</p>
              <p className="truncate text-xs text-slate-500">
                {documento.tieneVencimiento && documento.fechaVencimiento
                  ? `Vence: ${formatearFecha(documento.fechaVencimiento)}`
                  : 'Sin vencimiento'}{' '}
                · {documento.nombreArchivo}
              </p>
              {documento.estadoRevision === 'OBSERVADO' && documento.observacionRrhh && (
                <p className="truncate text-xs text-red-600">
                  Observación: {documento.observacionRrhh}
                </p>
              )}
              <div className="mt-1 flex gap-1.5">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badgeEstado.clase}`}
                >
                  {badgeEstado.etiqueta}
                </span>
                {badgeRevision && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badgeRevision.clase}`}
                  >
                    {badgeRevision.etiqueta}
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-1">
              <button
                type="button"
                className={CLASE_BOTON}
                onClick={() => onVer(documento)}
              >
                Ver
              </button>
              <button
                type="button"
                className={CLASE_BOTON}
                disabled={isOffline}
                onClick={() => onRenovar(documento)}
              >
                Renovar
              </button>
              {!documento.obligatorio && (
                <button
                  type="button"
                  className={`${CLASE_BOTON} border-red-200 text-red-600 hover:bg-red-50`}
                  disabled={isOffline}
                  onClick={() => onEliminar(documento)}
                >
                  Eliminar
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
