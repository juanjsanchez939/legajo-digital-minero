import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Eye,
  FileText,
  FileWarning,
  History,
  Mail,
  Phone,
  Upload,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useLegajoDetalle } from '@/hooks/useLegajoDetalle';
import { apiFetch } from '@/lib/apiClient';
import { formatearFecha, formatearFechaHora } from '@/lib/utils';
import { MarcaSemaforo } from '@/components/admin/MarcaSemaforo';
import { ModalNotificar } from '@/components/admin/ModalNotificar';
import { ModalObservar } from '@/components/admin/ModalObservar';
import { ModalCargaDelegada } from '@/components/admin/ModalCargaDelegada';
import type { DatosCargaDelegada } from '@/components/admin/ModalCargaDelegada';
import { VisorArchivo } from '@/components/documentos/VisorArchivo';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Documento, EstadoDocumento } from '@/types';

const ETIQUETA_VIGENCIA: Record<EstadoDocumento, string> = {
  VIGENTE: 'Vigente',
  PROXIMO: 'Próximo',
  VENCIDO: 'Vencido',
};

interface CargaPendiente {
  tipo: { idTipoDocumento: number; nombre: string };
  documentoActual?: Documento;
}

function iniciales(nombre: string): string {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();
}

export default function LegajoDetalle() {
  const { id } = useParams();
  const idNumero = id === undefined ? undefined : Number(id);
  const { detalle, loading, error, refetch } = useLegajoDetalle(idNumero);

  const [modalNotificar, setModalNotificar] = useState(false);
  const [confirmarEstado, setConfirmarEstado] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);
  const [docObservar, setDocObservar] = useState<Documento | null>(null);
  const [cargaPendiente, setCargaPendiente] = useState<CargaPendiente | null>(null);
  const [docVer, setDocVer] = useState<Documento | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (loading && !detalle) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (!detalle) {
    return (
      <AlertBanner variant="error">
        {error ?? 'No se pudo cargar el legajo'}
      </AlertBanner>
    );
  }

  async function ejecutarCambioEstadoLaboral() {
    if (!detalle) return;
    setErrorAccion(null);
    setCambiandoEstado(true);
    try {
      await apiFetch(`/api/admin/trabajadores/${idNumero}/estado-laboral`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !detalle.activo }),
      });
      await refetch();
      setConfirmarEstado(false);
    } catch (e) {
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al cambiar el estado'
      );
    } finally {
      setCambiandoEstado(false);
    }
  }

  async function enviarNotificacion(mensaje: string): Promise<boolean> {
    setErrorAccion(null);
    try {
      await apiFetch(`/api/admin/trabajadores/${idNumero}/notificar`, {
        method: 'POST',
        body: JSON.stringify({ mensaje }),
      });
      setMensajeExito('Notificación enviada');
      return true;
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'Error al notificar');
      return false;
    }
  }

  async function revisarDocumento(
    idDocumento: number,
    estadoRevision: 'VALIDADO' | 'OBSERVADO',
    observacionRrhh?: string
  ): Promise<boolean> {
    setErrorAccion(null);
    try {
      await apiFetch(`/api/admin/documentos/${idDocumento}/revisar`, {
        method: 'PATCH',
        body: JSON.stringify({ estadoRevision, observacionRrhh }),
      });
      await refetch();
      return true;
    } catch (e) {
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al revisar el documento'
      );
      return false;
    }
  }

  async function subirDelegado(datos: DatosCargaDelegada): Promise<boolean> {
    setErrorAccion(null);
    const form = new FormData();
    form.append('idTipoDocumento', String(datos.idTipoDocumento));
    form.append('tieneVencimiento', String(datos.tieneVencimiento));
    if (datos.fechaVencimiento) {
      form.append('fechaVencimiento', datos.fechaVencimiento);
    }
    if (datos.descripcion) {
      form.append('descripcion', datos.descripcion);
    }
    form.append('archivo', datos.archivo);
    try {
      await apiFetch(`/api/admin/trabajadores/${idNumero}/documentos`, {
        method: 'POST',
        body: form,
      });
      await refetch();
      return true;
    } catch (e) {
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al subir el documento'
      );
      return false;
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-mining-800 hover:text-mining-950 hover:underline"
        >
          <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Volver al padrón</span>
        </Link>
      </div>

      {(errorAccion ?? error) && (
        <AlertBanner variant="error">{errorAccion ?? error}</AlertBanner>
      )}
      {mensajeExito && (
        <AlertBanner variant="success">{mensajeExito}</AlertBanner>
      )}

      {/* Layout 360° asimétrico en escritorio: ficha sticky a la izquierda + auditoría a la derecha */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[330px_1fr] lg:items-start">
        <aside
          data-testid="detalle-trabajador"
          className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm lg:sticky lg:top-6"
        >
          <div className="bg-console-grid bg-mining-950 p-5 text-white">
            <div className="flex items-center gap-3.5">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-lg font-bold text-white">
                {iniciales(detalle.nombreCompleto)}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold leading-tight tracking-tight text-white">
                  {detalle.nombreCompleto}
                </h1>
                <p className="mt-0.5 font-mono text-xs text-blue-200 tabular-nums">
                  DNI: {detalle.dni}
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <MarcaSemaforo semaforo={detalle.semaforo} />
              <StatusBadge
                status={detalle.activo ? 'ACTIVO' : 'INACTIVO'}
                label={detalle.activo ? 'Activo' : 'Baja'}
                size="sm"
              />
            </div>

            {detalle.motivo && (
              <p className="mt-3 rounded-lg bg-white/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
                {detalle.motivo}
              </p>
            )}
          </div>

          <div className="space-y-4 p-5">
            <div className="space-y-2 text-sm text-muted-foreground">
              <p className="flex items-center gap-2 truncate">
                <Mail size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-mining-800" />
                <span className="truncate">{detalle.email}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone size={14} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-mining-800" />
                <span className="font-mono text-xs tabular-nums">{detalle.telefono}</span>
              </p>
              {detalle.especialidad && (
                <p className="rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs font-medium text-foreground">
                  {detalle.especialidad}
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-muted/30 p-2.5 text-center">
              <div>
                <p className="font-mono text-base font-bold text-signal-green tabular-nums">
                  {detalle.contadores.vigentes}
                </p>
                <p className="text-[10px] font-medium text-muted-foreground">Vigentes</p>
              </div>
              <div>
                <p className="font-mono text-base font-bold text-signal-amber tabular-nums">
                  {detalle.contadores.pendientes + detalle.contadores.proximos}
                </p>
                <p className="text-[10px] font-medium text-muted-foreground">Atención</p>
              </div>
              <div>
                <p className="font-mono text-base font-bold text-signal-red tabular-nums">
                  {detalle.contadores.vencidos + detalle.contadores.faltantes}
                </p>
                <p className="text-[10px] font-medium text-muted-foreground">Críticos</p>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                className="w-full"
                onClick={() => setModalNotificar(true)}
              >
                <Bell size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Enviar notificación</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={
                  detalle.activo
                    ? 'w-full border-signal-red-border text-signal-red hover:bg-signal-red-soft hover:text-signal-red'
                    : 'w-full border-signal-green-border text-signal-green hover:bg-signal-green-soft hover:text-signal-green'
                }
                onClick={() => setConfirmarEstado(true)}
              >
                {detalle.activo ? (
                  <>
                    <UserX size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>Dar de baja</span>
                  </>
                ) : (
                  <>
                    <UserCheck size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>Reactivar</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-5">

      {/* Documentos cargados */}
      <Card data-testid="documentos-cargados">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <FileText
              size={17}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-mining-800"
            />
            <span>Documentos cargados</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {detalle.documentos.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Todavía no cargó documentos."
              className="border-0 bg-transparent py-6"
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {detalle.documentos.map((documento) => (
                <li
                  key={documento.idDocumento}
                  data-testid="documento-admin"
                  className="flex flex-col gap-3 rounded-xl border border-border bg-muted/20 p-4 transition-colors hover:border-mining-700/25 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      {documento.tipoNombre}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {documento.tieneVencimiento && documento.fechaVencimiento
                        ? `Vence: ${formatearFecha(documento.fechaVencimiento)}`
                        : 'Sin vencimiento'}{' '}
                      · {documento.nombreArchivo}
                    </p>
                    {documento.observacionRrhh && (
                      <p className="rounded-md border border-signal-red-border bg-signal-red-soft px-2.5 py-1 text-xs font-medium text-signal-red">
                        Observación: {documento.observacionRrhh}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <StatusBadge
                        status={documento.estado}
                        label={ETIQUETA_VIGENCIA[documento.estado]}
                        size="sm"
                      />
                      {documento.estadoRevision === 'PENDIENTE' && (
                        <StatusBadge
                          status="PENDIENTE"
                          label="En revisión"
                          size="sm"
                        />
                      )}
                      {documento.estadoRevision === 'OBSERVADO' && (
                        <StatusBadge status="OBSERVADO" size="sm" />
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setDocVer(documento)}
                    >
                      <Eye size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Ver archivo</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-signal-green-border text-signal-green hover:bg-signal-green-soft hover:text-signal-green"
                      onClick={() =>
                        void revisarDocumento(documento.idDocumento, 'VALIDADO')
                      }
                    >
                      <CheckCircle2
                        size={14}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Validar</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-signal-red-border text-signal-red hover:bg-signal-red-soft hover:text-signal-red"
                      onClick={() => setDocObservar(documento)}
                    >
                      <AlertTriangle
                        size={14}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Observar</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        setCargaPendiente({
                          tipo: {
                            idTipoDocumento: documento.idTipoDocumento,
                            nombre: documento.tipoNombre,
                          },
                          documentoActual: documento,
                        })
                      }
                    >
                      <Upload size={14} strokeWidth={1.75} aria-hidden="true" />
                      <span>Subir / Actualizar</span>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Documentos faltantes */}
      <Card data-testid="documentos-faltantes">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <FileWarning
              size={17}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-signal-red"
            />
            <span>Documentos faltantes</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {detalle.documentosFaltantes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No faltan documentos obligatorios.
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {detalle.documentosFaltantes.map((tipo) => (
                <li
                  key={tipo.idTipoDocumento}
                  data-testid="faltante-admin"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-signal-red-border bg-signal-red-soft/60 px-4 py-3"
                >
                  <div className="flex items-center gap-2.5">
                    <StatusBadge status="FALTANTE" size="sm" />
                    <span className="text-sm font-semibold text-foreground">
                      {tipo.nombre}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setCargaPendiente({
                        tipo: {
                          idTipoDocumento: tipo.idTipoDocumento,
                          nombre: tipo.nombre,
                        },
                      })
                    }
                  >
                    <Upload size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span>Subir por RRHH</span>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Historial de verificaciones */}
      <Card data-testid="historial-verificaciones">
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <History
              size={17}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-mining-800"
            />
            <span>Historial de verificaciones en garita</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {detalle.ultimasVerificaciones.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Sin verificaciones registradas.
            </p>
          ) : (
            <Table className="min-w-[520px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Fecha y hora</TableHead>
                  <TableHead>Método</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead>Semáforo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detalle.ultimasVerificaciones.map((verificacion) => (
                  <TableRow
                    key={verificacion.idVerificacion}
                    data-testid="fila-verificacion"
                  >
                    <TableCell className="font-mono text-xs tabular-nums">
                      {formatearFechaHora(verificacion.fechaVerificacion)}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {verificacion.metodo}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                      {verificacion.ipVerificador ?? '—'}
                    </TableCell>
                    <TableCell>
                      <MarcaSemaforo semaforo={verificacion.estadoVerificado} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmarEstado}
        onOpenChange={setConfirmarEstado}
        title={
          detalle.activo ? 'Dar de baja trabajador' : 'Reactivar trabajador'
        }
        description={
          detalle.activo
            ? `¿Seguro que querés dar de baja a ${detalle.nombreCompleto}? Su QR quedará bloqueado de inmediato en garita y se cerrarán sus sesiones.`
            : `¿Seguro que querés reactivar a ${detalle.nombreCompleto}? Volverá a evaluarse su semáforo de aptitud.`
        }
        confirmLabel={detalle.activo ? 'Confirmar baja' : 'Confirmar reactivación'}
        variant={detalle.activo ? 'destructive' : 'default'}
        loading={cambiandoEstado}
        onConfirm={ejecutarCambioEstadoLaboral}
      />

      {modalNotificar && (
        <ModalNotificar
          onCerrar={() => setModalNotificar(false)}
          onEnviar={enviarNotificacion}
        />
      )}

      {docObservar && (
        <ModalObservar
          onCerrar={() => setDocObservar(null)}
          onConfirmar={(motivo) =>
            revisarDocumento(docObservar.idDocumento, 'OBSERVADO', motivo)
          }
        />
      )}

      {cargaPendiente && (
        <ModalCargaDelegada
          tipo={cargaPendiente.tipo}
          documentoActual={cargaPendiente.documentoActual}
          onCerrar={() => setCargaPendiente(null)}
          onSubir={subirDelegado}
        />
      )}

      {docVer && (
        <VisorArchivo documento={docVer} onCerrar={() => setDocVer(null)} />
      )}
    </div>
  );
}
