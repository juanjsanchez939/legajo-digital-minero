import { Eye, FileText, RefreshCw, Trash2 } from 'lucide-react';
import type { Documento, EstadoDocumento, EstadoRevision } from '@/types';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge, type StatusBadgeVariant } from '@/components/ui/status-badge';
import { formatearFecha } from '@/lib/utils';

interface ListaDocumentosProps {
  documentos: Documento[];
  isOffline: boolean;
  onVer: (documento: Documento) => void;
  onRenovar: (documento: Documento) => void;
  onEliminar: (documento: Documento) => void;
}

const BADGE_ESTADO: Record<
  EstadoDocumento,
  { status: StatusBadgeVariant; label: string }
> = {
  VIGENTE: { status: 'VIGENTE', label: 'Vigente' },
  PROXIMO: { status: 'PROXIMO', label: 'Próximo' },
  VENCIDO: { status: 'VENCIDO', label: 'Vencido' },
};

const BADGE_REVISION: Record<
  EstadoRevision,
  { status: StatusBadgeVariant; label: string } | null
> = {
  VALIDADO: null,
  PENDIENTE: { status: 'PENDIENTE', label: 'En revisión' },
  OBSERVADO: { status: 'OBSERVADO', label: 'Observado' },
};

export function ListaDocumentos({
  documentos,
  isOffline,
  onVer,
  onRenovar,
  onEliminar,
}: ListaDocumentosProps) {
  if (documentos.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Todavía no cargaste documentos."
        description="Subí tus certificados obligatorios u opcionales para mantener tu legajo al día."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {documentos.map((documento) => {
        const badgeEstado = BADGE_ESTADO[documento.estado];
        const badgeRevision = BADGE_REVISION[documento.estadoRevision];

        return (
          <li
            key={documento.idDocumento}
            className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-copper-500/45 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold text-foreground">
                  {documento.tipoNombre}
                </p>
                {documento.obligatorio && (
                  <span className="rounded-sm border border-copper-400/35 bg-copper-50 px-1.5 py-0.5 text-[11px] font-semibold text-copper-700">
                    Obligatorio
                  </span>
                )}
              </div>

              <p className="truncate font-mono text-xs text-muted-foreground tabular-nums">
                {documento.tieneVencimiento && documento.fechaVencimiento
                  ? `Vence: ${formatearFecha(documento.fechaVencimiento)}`
                  : 'Sin vencimiento'}{' '}
                · {documento.nombreArchivo}
              </p>

              {documento.estadoRevision === 'OBSERVADO' &&
                documento.observacionRrhh && (
                  <p className="rounded-md border border-signal-red-border bg-signal-red-soft px-2.5 py-1 text-xs font-medium text-signal-red">
                    Observación: {documento.observacionRrhh}
                  </p>
                )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                <StatusBadge
                  status={badgeEstado.status}
                  label={badgeEstado.label}
                  size="sm"
                />
                {badgeRevision && (
                  <StatusBadge
                    status={badgeRevision.status}
                    label={badgeRevision.label}
                    size="sm"
                  />
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:flex-col sm:items-stretch">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onVer(documento)}
              >
                <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Ver</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isOffline}
                onClick={() => onRenovar(documento)}
              >
                <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Renovar</span>
              </Button>
              {!documento.obligatorio && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-signal-red-border text-signal-red hover:bg-signal-red-soft hover:text-signal-red"
                  disabled={isOffline}
                  onClick={() => onEliminar(documento)}
                >
                  <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Eliminar</span>
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
