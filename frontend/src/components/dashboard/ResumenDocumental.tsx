import { Link } from 'react-router-dom';
import type { Documento, TipoDocumento } from '@/types';
import { formatearFecha } from '@/lib/utils';

interface ResumenDocumentalProps {
  tiposDocumento: TipoDocumento[];
  documentos: Documento[];
}

type EstadoFila =
  | 'VIGENTE'
  | 'EN_REVISION'
  | 'PROXIMO'
  | 'VENCIDO'
  | 'OBSERVADO'
  | 'FALTANTE'
  | 'SIN_CARGAR';

const ESTILOS_ESTADO: Record<
  EstadoFila,
  { etiqueta: string; barra: string; badge: string }
> = {
  VIGENTE: {
    etiqueta: 'Vigente',
    barra: 'bg-green-500',
    badge: 'bg-green-100 text-green-700',
  },
  EN_REVISION: {
    etiqueta: 'En revisión',
    barra: 'bg-amber-400',
    badge: 'bg-amber-100 text-amber-700',
  },
  PROXIMO: {
    etiqueta: 'Próximo',
    barra: 'bg-amber-400',
    badge: 'bg-amber-100 text-amber-700',
  },
  VENCIDO: {
    etiqueta: 'Vencido',
    barra: 'bg-red-600',
    badge: 'bg-red-100 text-red-700',
  },
  OBSERVADO: {
    etiqueta: 'Observado',
    barra: 'bg-red-600',
    badge: 'bg-red-100 text-red-700',
  },
  FALTANTE: {
    etiqueta: 'Faltante',
    barra: 'bg-red-600',
    badge: 'bg-red-100 text-red-700',
  },
  SIN_CARGAR: {
    etiqueta: 'Sin cargar',
    barra: 'bg-slate-300',
    badge: 'bg-slate-100 text-slate-600',
  },
};

function estadoDeFila(
  tipo: TipoDocumento,
  documento: Documento | undefined
): { estado: EstadoFila; detalle: string } {
  if (!documento) {
    return tipo.obligatorio
      ? { estado: 'FALTANTE', detalle: 'Obligatorio — sin cargar' }
      : { estado: 'SIN_CARGAR', detalle: 'Opcional — sin cargar' };
  }

  if (documento.estadoRevision === 'OBSERVADO') {
    return {
      estado: 'OBSERVADO',
      detalle: `OBSERVADO POR RRHH${documento.observacionRrhh ? `: ${documento.observacionRrhh}` : ''}`,
    };
  }
  if (documento.estado === 'VENCIDO') {
    return {
      estado: 'VENCIDO',
      detalle: `VENCIDO${documento.fechaVencimiento ? ` ${formatearFecha(documento.fechaVencimiento)}` : ''}`,
    };
  }
  if (documento.estado === 'PROXIMO') {
    return {
      estado: 'PROXIMO',
      detalle: documento.fechaVencimiento
        ? `PRÓXIMO A VENCER ${formatearFecha(documento.fechaVencimiento)}`
        : 'PRÓXIMO A VENCER',
    };
  }
  if (documento.estadoRevision === 'PENDIENTE') {
    return { estado: 'EN_REVISION', detalle: 'Pendiente de revisión por RRHH' };
  }
  return {
    estado: 'VIGENTE',
    detalle: documento.fechaVencimiento
      ? `VIGENTE ${formatearFecha(documento.fechaVencimiento)}`
      : 'VIGENTE',
  };
}

export function ResumenDocumental({
  tiposDocumento,
  documentos,
}: ResumenDocumentalProps) {
  return (
    <section
      className="mt-4 rounded-lg bg-white p-4 shadow"
      data-testid="resumen-documental"
    >
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
        Resumen documental
      </h3>
      <ul className="mt-2 flex flex-col">
        {tiposDocumento.map((tipo) => {
          const documento = documentos.find(
            (d) => d.idTipoDocumento === tipo.idTipoDocumento
          );
          const { estado, detalle } = estadoDeFila(tipo, documento);
          const estilos = ESTILOS_ESTADO[estado];

          return (
            <li
              key={tipo.idTipoDocumento}
              className="flex items-center gap-3 border-b border-slate-100 py-2.5 last:border-b-0"
            >
              <span
                className={`h-10 w-1.5 shrink-0 rounded ${estilos.barra}`}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {tipo.nombre}
                  {tipo.obligatorio && (
                    <span className="ml-1 text-xs text-slate-400">
                      (Obligatorio)
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-slate-500">{detalle}</p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${estilos.badge}`}
              >
                {estilos.etiqueta}
              </span>
              <Link
                to="/documentos"
                className="shrink-0 text-xs font-semibold text-blue-700 hover:underline"
              >
                {documento ? 'Actualizar' : 'Cargar'}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
