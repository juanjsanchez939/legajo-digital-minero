import {
  AlertTriangle,
  Ban,
  Clock,
  Lock,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import type { VerificacionResponse } from '@/types';
import { HttpError } from '@/lib/apiClient';
import { formatearFecha, formatearFechaHora } from '@/lib/utils';
import { StatusBadge, type StatusBadgeVariant } from '@/components/ui/status-badge';

const ETIQUETA_SEMAFORO: Record<VerificacionResponse['semaforoGeneral'], string> = {
  VERDE: 'APTO',
  AMARILLO: 'ATENCIÓN',
  ROJO: 'NO APTO',
};

const SUBTITULO_SEMAFORO: Record<VerificacionResponse['semaforoGeneral'], string> = {
  VERDE: 'Habilitado para operar',
  AMARILLO: 'Revisar documentación próxima o pendiente',
  ROJO: 'Ingreso no habilitado',
};

const BANNER_SEMAFORO: Record<
  VerificacionResponse['semaforoGeneral'],
  { bg: string; icon: LucideIcon }
> = {
  VERDE: { bg: 'bg-signal-green text-white', icon: ShieldCheck },
  AMARILLO: { bg: 'bg-signal-amber text-white', icon: AlertTriangle },
  ROJO: { bg: 'bg-signal-red text-white', icon: ShieldAlert },
};

const ESTADOS_BADGE = new Set<string>([
  'VIGENTE',
  'PROXIMO',
  'VENCIDO',
  'FALTANTE',
  'VALIDADO',
  'PENDIENTE',
  'OBSERVADO',
]);

/** Convierte errores de la API de verificación en mensajes para la garita. */
export function mapearErrorVerificacion(error: unknown): string {
  if (error instanceof HttpError && error.status === 404) {
    return 'No se encontró la credencial solicitada.';
  }
  const mensaje = error instanceof Error ? error.message : 'Error inesperado';
  if (mensaje.includes('404')) {
    return 'No se encontró la credencial solicitada.';
  }
  if (mensaje.includes('Sin conexión')) {
    return mensaje;
  }
  return 'No se pudo verificar la credencial.';
}

/**
 * Solo se renderiza la foto si la URL es realmente servible (absoluta o /api/…).
 * El backend devuelve el nombre relativo del storage, que no es una URL.
 */
function fotoServible(foto: string | null | undefined): foto is string {
  if (!foto) return false;
  return (
    /^(https?:)?\/\//i.test(foto) ||
    foto.startsWith('/') ||
    foto.startsWith('data:') ||
    foto.startsWith('blob:')
  );
}

interface CredencialVerificacionProps {
  resultado: VerificacionResponse;
}

export function CredencialVerificacion({ resultado }: CredencialVerificacionProps) {
  const inactivo = !resultado.activo;
  const etiqueta = inactivo
    ? 'TRABAJADOR INACTIVO'
    : ETIQUETA_SEMAFORO[resultado.semaforoGeneral];
  const subtitulo = inactivo
    ? 'Baja laboral vigente — ingreso no habilitado'
    : SUBTITULO_SEMAFORO[resultado.semaforoGeneral];
  const banner = inactivo
    ? { bg: 'bg-signal-red text-white', icon: Ban }
    : BANNER_SEMAFORO[resultado.semaforoGeneral];
  const BannerIcon = banner.icon;

  const iniciales = resultado.nombreCompleto
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0])
    .join('')
    .toUpperCase();

  return (
    <article
      className="overflow-hidden rounded-xl border border-border bg-card shadow-md animate-fade-up"
      data-testid="credencial"
    >
      {(inactivo || resultado.semaforoGeneral !== 'VERDE') && (
        <div className="bg-safety-stripe h-1.5 w-full" aria-hidden="true" />
      )}
      {/* Encabezado de semáforo de alto contraste para lectura rápida en garita */}
      <div className={`px-5 py-5 ${banner.bg}`}>
        <div className="flex items-center gap-3.5">
          <div
            className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-black/15"
            aria-hidden="true"
          >
            <BannerIcon size={28} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="font-display text-xl font-bold tracking-tight sm:text-2xl">
              {etiqueta}
            </p>
            <p className="text-xs font-medium text-white/90 sm:text-sm">
              {subtitulo}
            </p>
          </div>
        </div>
        {resultado.motivo && (
          <p className="mt-3 rounded-md bg-black/15 px-3 py-2 text-xs font-medium text-white sm:text-sm">
            {resultado.motivo}
          </p>
        )}
      </div>

      {/* Identidad del titular */}
      <div className="p-5">
        <div className="flex items-center gap-4">
          {fotoServible(resultado.fotoPerfilUrl) ? (
            <img
              src={resultado.fotoPerfilUrl}
              alt={`Foto de ${resultado.nombreCompleto}`}
              className="size-16 shrink-0 rounded-lg border-2 border-border object-cover"
            />
          ) : (
            <div className="flex size-16 shrink-0 items-center justify-center rounded-lg border border-copper-400/35 bg-mining-950 font-display text-lg font-bold text-copper-400">
              {iniciales}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold tracking-tight text-foreground">
              {resultado.nombreCompleto}
            </h2>
            <p className="mt-0.5 font-mono text-sm font-medium text-muted-foreground tabular-nums">
              DNI: {resultado.dniEnmascarado}
            </p>
            {resultado.especialidad && (
              <p className="mt-0.5 truncate text-sm text-muted-foreground">
                {resultado.especialidad}
              </p>
            )}
          </div>
        </div>

        {/* Sello de fecha y hora de verificación */}
        <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Clock size={13} strokeWidth={1.75} aria-hidden="true" />
            Consultado: {formatearFechaHora(resultado.fechaHoraConsultaUtc)}
          </span>
        </div>

        {/* Tabla compacta de estado documental */}
        <div className="mt-4 overflow-x-auto rounded-lg border border-border">
          <table
            className="w-full border-collapse text-left text-sm"
            data-testid="tabla-documentos"
          >
            <thead>
              <tr className="border-b border-border bg-mining-50 text-xs font-semibold text-muted-foreground">
                <th className="px-3 py-2.5">Documento</th>
                <th className="px-3 py-2.5">Vigencia</th>
                <th className="px-3 py-2.5">Revisión</th>
                <th className="px-3 py-2.5">Vencimiento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {resultado.documentos.map((documento, indice) => (
                <tr key={`${documento.tipoNombre}-${indice}`}>
                  <td className="px-3 py-2.5 font-medium text-foreground">
                    {documento.tipoNombre}
                  </td>
                  <td className="px-3 py-2.5">
                    {ESTADOS_BADGE.has(documento.estadoVigencia) ? (
                      <StatusBadge
                        status={documento.estadoVigencia as StatusBadgeVariant}
                        size="sm"
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {documento.estadoVigencia}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    {ESTADOS_BADGE.has(documento.estadoRevision) ? (
                      <StatusBadge
                        status={documento.estadoRevision as StatusBadgeVariant}
                        size="sm"
                      />
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {documento.estadoRevision}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground tabular-nums">
                    {documento.fechaVencimiento
                      ? formatearFecha(documento.fechaVencimiento)
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
          <span>Verificación de garita — los archivos originales no se exponen.</span>
        </p>
      </div>
    </article>
  );
}
