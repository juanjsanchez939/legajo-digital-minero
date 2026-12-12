import { Link } from 'react-router-dom';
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
    <div className="mt-4 flex flex-col gap-4">
      {proximos.length > 0 && (
        <section className="rounded-lg bg-white p-4 shadow">
          <h3 className="text-sm font-semibold text-amber-600">
            Próximos a vencer
          </h3>
          <ul className="mt-2 flex flex-col gap-2">
            {proximos.map((documento) => (
              <li
                key={documento.idDocumento}
                data-testid="item-proximo"
                className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium">{documento.tipoNombre}</p>
                  <p className="text-xs text-slate-500">
                    {documento.fechaVencimiento
                      ? `Vence: ${formatearFecha(documento.fechaVencimiento)}`
                      : 'Pendiente de revisión'}
                  </p>
                </div>
                <Link
                  to="/documentos"
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Actualizar
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(criticos.length > 0 || documentosFaltantes.length > 0) && (
        <section
          className="rounded-lg border border-red-200 bg-red-50 p-4 shadow"
          data-testid="lista-vencidos"
        >
          <h3 className="text-sm font-semibold text-red-700">
            Vencidos / Observados / Faltantes
          </h3>
          <ul className="mt-2 flex flex-col gap-2">
            {criticos.map((documento) => (
              <li
                key={documento.idDocumento}
                className="flex items-center justify-between rounded-md border border-red-300 bg-white px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-red-700">
                    {documento.tipoNombre}
                  </p>
                  <p className="text-xs text-slate-600">
                    {documento.estado === 'VENCIDO'
                      ? `VENCIDO${documento.fechaVencimiento ? ` ${formatearFecha(documento.fechaVencimiento)}` : ''}`
                      : `OBSERVADO POR RRHH${documento.observacionRrhh ? `: ${documento.observacionRrhh}` : ''}`}
                  </p>
                </div>
                <Link
                  to="/documentos"
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  Renovar
                </Link>
              </li>
            ))}
            {documentosFaltantes.map((tipo) => (
              <li
                key={`faltante-${tipo.idTipoDocumento}`}
                className="flex items-center justify-between rounded-md border border-red-300 bg-white px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-red-700">{tipo.nombre}</p>
                  <p className="text-xs font-semibold text-red-600">FALTANTE</p>
                </div>
                <Link
                  to="/documentos"
                  className="text-xs font-semibold text-red-700 hover:underline"
                >
                  Cargar
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
