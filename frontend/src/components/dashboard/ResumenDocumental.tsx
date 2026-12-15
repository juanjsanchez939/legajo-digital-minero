import { Link } from 'react-router-dom';
import { ChevronRight, FileText } from 'lucide-react';
import type { Documento, TipoDocumento } from '@/types';
import { StatusBadge, type StatusBadgeVariant } from '@/components/ui/status-badge';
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
  { barra: string; badgeStatus?: StatusBadgeVariant; etiqueta: string }
> = {
  VIGENTE: { barra: 'bg-signal-green', badgeStatus: 'VIGENTE', etiqueta: 'Vigente' },
  EN_REVISION: { barra: 'bg-signal-amber', badgeStatus: 'PENDIENTE', etiqueta: 'En revisión' },
  PROXIMO: { barra: 'bg-signal-amber', badgeStatus: 'PROXIMO', etiqueta: 'Próximo' },
  VENCIDO: { barra: 'bg-signal-red', badgeStatus: 'VENCIDO', etiqueta: 'Vencido' },
  OBSERVADO: { barra: 'bg-signal-red', badgeStatus: 'OBSERVADO', etiqueta: 'Observado' },
  FALTANTE: { barra: 'bg-signal-red', badgeStatus: 'FALTANTE', etiqueta: 'Faltante' },
  SIN_CARGAR: { barra: 'bg-slate-300', etiqueta: 'Sin cargar' },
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
      className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
      data-testid="resumen-documental"
    >
      <div className="flex items-center gap-2 border-b border-border bg-slate-50/80 px-4 py-3">
        <FileText
          size={16}
          strokeWidth={1.75}
          aria-hidden="true"
          className="text-mining-800"
        />
        <h3 className="text-sm font-semibold text-foreground">
          Resumen documental
        </h3>
      </div>

      <ul className="divide-y divide-border/70 px-4">
        {tiposDocumento.map((tipo) => {
          const documento = documentos.find(
            (d) => d.idTipoDocumento === tipo.idTipoDocumento
          );
          const { estado, detalle } = estadoDeFila(tipo, documento);
          const estilos = ESTILOS_ESTADO[estado];

          return (
            <li
              key={tipo.idTipoDocumento}
              className="flex items-center gap-3 py-3"
            >
              <span
                className={`h-10 w-1.5 shrink-0 rounded-full ${estilos.barra}`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {tipo.nombre}
                  {tipo.obligatorio && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      (Obligatorio)
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-muted-foreground tabular-nums">
                  {detalle}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {estilos.badgeStatus ? (
                  <StatusBadge
                    status={estilos.badgeStatus}
                    label={estilos.etiqueta}
                    size="sm"
                  />
                ) : (
                  <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {estilos.etiqueta}
                  </span>
                )}
                <Link
                  to="/documentos"
                  className="inline-flex items-center gap-0.5 text-xs font-semibold text-mining-800 hover:text-mining-950 hover:underline"
                >
                  <span>{documento ? 'Actualizar' : 'Cargar'}</span>
                  <ChevronRight size={13} strokeWidth={2} aria-hidden="true" />
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
