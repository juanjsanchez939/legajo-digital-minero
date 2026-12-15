import { Link } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Clock } from 'lucide-react';
import type { Documento, TipoDocumento } from '@/types';
import { formatearFecha } from '@/lib/utils';

interface ListaPrioritariaProps {
  documentos: Documento[];
  documentosFaltantes: TipoDocumento[];
}

const FALTA_VENCIMIENTO = '9999-12-31';

export function ListaPrioritaria({
  documentos,
  documentosFaltantes,
}: ListaPrioritariaProps) {
  const proximos = documentos
    .filter((d) => d.estado === 'PROXIMO' || d.estadoRevision === 'PENDIENTE')
    .sort((a, b) =>
      (a.fechaVencimiento ?? FALTA_VENCIMIENTO).localeCompare(
        b.fechaVencimiento ?? FALTA_VENCIMIENTO
      )
    )
    .slice(0, 5);

  const criticos = documentos.filter(
    (d) => d.estado === 'VENCIDO' || d.estadoRevision === 'OBSERVADO'
  );

  if (
    proximos.length === 0 &&
    criticos.length === 0 &&
    documentosFaltantes.length === 0
  ) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      {proximos.length > 0 && (
        <section className="rounded-2xl border border-signal-amber-border bg-card p-4 shadow-2xs">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-signal-amber">
            <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Próximos a vencer</span>
          </h3>
          <ul className="mt-3 flex flex-col gap-2">
            {proximos.map((documento) => (
              <li
                key={documento.idDocumento}
                data-testid="item-proximo"
                className="flex items-center justify-between gap-3 rounded-xl border border-signal-amber-border/70 bg-signal-amber-soft/70 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">
                    {documento.tipoNombre}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {documento.fechaVencimiento
                      ? `Vence: ${formatearFecha(documento.fechaVencimiento)}`
                      : 'Pendiente de revisión'}
                  </p>
                </div>
                <Link
                  to="/documentos"
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-card px-2.5 py-1.5 text-xs font-semibold text-mining-800 shadow-2xs ring-1 ring-border transition-colors hover:bg-mining-50"
                >
                  <span>Actualizar</span>
                  <ChevronRight size={13} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(criticos.length > 0 || documentosFaltantes.length > 0) && (
        <section
          className="rounded-2xl border border-signal-red-border bg-signal-red-soft/60 p-4 shadow-2xs"
          data-testid="lista-vencidos"
        >
          <h3 className="flex items-center gap-2 text-sm font-semibold text-signal-red">
            <AlertTriangle size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Vencidos / Observados / Faltantes</span>
          </h3>
          <ul className="mt-3 flex flex-col gap-2">
            {criticos.map((documento) => (
              <li
                key={documento.idDocumento}
                className="flex items-center justify-between gap-3 rounded-xl border border-signal-red-border/80 bg-card px-3.5 py-2.5 text-sm shadow-2xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-signal-red">
                    {documento.tipoNombre}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {documento.estado === 'VENCIDO'
                      ? `VENCIDO${documento.fechaVencimiento ? ` ${formatearFecha(documento.fechaVencimiento)}` : ''}`
                      : `OBSERVADO POR RRHH${documento.observacionRrhh ? `: ${documento.observacionRrhh}` : ''}`}
                  </p>
                </div>
                <Link
                  to="/documentos"
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-signal-red-soft px-2.5 py-1.5 text-xs font-semibold text-signal-red ring-1 ring-signal-red-border transition-colors hover:bg-signal-red hover:text-white"
                >
                  <span>Renovar</span>
                  <ChevronRight size={13} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ))}
            {documentosFaltantes.map((tipo) => (
              <li
                key={`faltante-${tipo.idTipoDocumento}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-signal-red-border/80 bg-card px-3.5 py-2.5 text-sm shadow-2xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-signal-red">
                    {tipo.nombre}
                  </p>
                  <p className="text-xs font-semibold text-signal-red">
                    FALTANTE
                  </p>
                </div>
                <Link
                  to="/documentos"
                  className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-signal-red-soft px-2.5 py-1.5 text-xs font-semibold text-signal-red ring-1 ring-signal-red-border transition-colors hover:bg-signal-red hover:text-white"
                >
                  <span>Cargar</span>
                  <ChevronRight size={13} strokeWidth={2} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
