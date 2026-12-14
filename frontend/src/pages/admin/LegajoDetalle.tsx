import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useLegajoDetalle } from '@/hooks/useLegajoDetalle';
import { apiFetch } from '@/lib/apiClient';
import { formatearFecha, formatearFechaHora } from '@/lib/utils';
import { MarcaSemaforo } from '@/components/admin/MarcaSemaforo';
import { ModalNotificar } from '@/components/admin/ModalNotificar';
import { ModalObservar } from '@/components/admin/ModalObservar';
import { ModalCargaDelegada } from '@/components/admin/ModalCargaDelegada';
import type { DatosCargaDelegada } from '@/components/admin/ModalCargaDelegada';
import { VisorArchivo } from '@/components/documentos/VisorArchivo';
import type { Documento, EstadoDocumento } from '@/types';

const ETIQUETA_VIGENCIA: Record<EstadoDocumento, string> = {
  VIGENTE: 'Vigente',
  PROXIMO: 'Próximo',
  VENCIDO: 'Vencido',
};

const CLASE_VIGENCIA: Record<EstadoDocumento, string> = {
  VIGENTE: 'bg-green-100 text-green-700',
  PROXIMO: 'bg-amber-100 text-amber-700',
  VENCIDO: 'bg-red-100 text-red-700',
};

const CLASE_BOTON =
  'rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100';

interface CargaPendiente {
  tipo: { idTipoDocumento: number; nombre: string };
  documentoActual?: Documento;
}

export default function LegajoDetalle() {
  const { id } = useParams();
  const idNumero = id === undefined ? undefined : Number(id);
  const { detalle, loading, error, refetch } = useLegajoDetalle(idNumero);

  const [modalNotificar, setModalNotificar] = useState(false);
  const [docObservar, setDocObservar] = useState<Documento | null>(null);
  const [cargaPendiente, setCargaPendiente] = useState<CargaPendiente | null>(null);
  const [docVer, setDocVer] = useState<Documento | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  if (loading && !detalle) {
    return <p className="p-6 text-center text-sm text-slate-500">Cargando…</p>;
  }

  if (!detalle) {
    return (
      <p role="alert" className="p-6 text-center text-sm text-red-600">
        {error ?? 'No se pudo cargar el legajo'}
      </p>
    );
  }

  async function cambiarEstadoLaboral() {
    if (!detalle) return;
    const confirmado = window.confirm('¿Cambiar el estado laboral del trabajador?');
    if (!confirmado) return;
    setErrorAccion(null);
    try {
      await apiFetch(`/api/admin/trabajadores/${idNumero}/estado-laboral`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !detalle.activo }),
      });
      await refetch();
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'Error al cambiar el estado');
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
      setErrorAccion(e instanceof Error ? e.message : 'Error al revisar el documento');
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
      setErrorAccion(e instanceof Error ? e.message : 'Error al subir el documento');
      return false;
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {(errorAccion ?? error) && (
        <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorAccion ?? error}
        </div>
      )}
      {mensajeExito && (
        <div role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {mensajeExito}
        </div>
      )}

      <section
        data-testid="detalle-trabajador"
        className="rounded-lg bg-white p-4 shadow"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#0f2e5a]">{detalle.nombreCompleto}</h1>
            <p className="text-sm text-slate-600">
              DNI: {detalle.dni} · {detalle.email}
            </p>
            <p className="text-sm text-slate-600">
              {detalle.telefono}
              {detalle.especialidad ? ` · ${detalle.especialidad}` : ''}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <MarcaSemaforo semaforo={detalle.semaforo} />
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  detalle.activo
                    ? 'bg-green-100 text-green-700'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {detalle.activo ? 'Activo' : 'Baja'}
              </span>
            </div>
            {detalle.motivo && (
              <p className="mt-1 text-xs text-slate-500">{detalle.motivo}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void cambiarEstadoLaboral()}
              className={`${CLASE_BOTON} ${
                detalle.activo ? 'border-red-200 text-red-600 hover:bg-red-50' : ''
              }`}
            >
              {detalle.activo ? 'Dar de baja' : 'Reactivar'}
            </button>
            <button
              type="button"
              onClick={() => setModalNotificar(true)}
              className={CLASE_BOTON}
            >
              Enviar notificación
            </button>
          </div>
        </div>
      </section>

      <section
        data-testid="documentos-cargados"
        className="rounded-lg bg-white p-4 shadow"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
          Documentos cargados
        </h2>
        {detalle.documentos.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Todavía no cargó documentos.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {detalle.documentos.map((documento) => (
              <li
                key={documento.idDocumento}
                data-testid="documento-admin"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{documento.tipoNombre}</p>
                  <p className="text-xs text-slate-500">
                    {documento.tieneVencimiento && documento.fechaVencimiento
                      ? `Vence: ${formatearFecha(documento.fechaVencimiento)}`
                      : 'Sin vencimiento'}{' '}
                    · {documento.nombreArchivo}
                  </p>
                  {documento.observacionRrhh && (
                    <p className="text-xs text-red-600">
                      Observación: {documento.observacionRrhh}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${CLASE_VIGENCIA[documento.estado]}`}
                    >
                      {ETIQUETA_VIGENCIA[documento.estado]}
                    </span>
                    {documento.estadoRevision === 'PENDIENTE' && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                        En revisión
                      </span>
                    )}
                    {documento.estadoRevision === 'OBSERVADO' && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                        Observado
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    className={CLASE_BOTON}
                    onClick={() => setDocVer(documento)}
                  >
                    Ver archivo
                  </button>
                  <button
                    type="button"
                    className={CLASE_BOTON}
                    onClick={() => void revisarDocumento(documento.idDocumento, 'VALIDADO')}
                  >
                    Validar
                  </button>
                  <button
                    type="button"
                    className={`${CLASE_BOTON} border-red-200 text-red-600 hover:bg-red-50`}
                    onClick={() => setDocObservar(documento)}
                  >
                    Observar
                  </button>
                  <button
                    type="button"
                    className={CLASE_BOTON}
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
                    Subir / Actualizar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        data-testid="documentos-faltantes"
        className="rounded-lg bg-white p-4 shadow"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
          Documentos faltantes
        </h2>
        {detalle.documentosFaltantes.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No faltan documentos obligatorios.</p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {detalle.documentosFaltantes.map((tipo) => (
              <li
                key={tipo.idTipoDocumento}
                data-testid="faltante-admin"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 p-3"
              >
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
                    Faltante
                  </span>
                  <span className="text-sm font-medium">{tipo.nombre}</span>
                </div>
                <button
                  type="button"
                  className={CLASE_BOTON}
                  onClick={() =>
                    setCargaPendiente({
                      tipo: { idTipoDocumento: tipo.idTipoDocumento, nombre: tipo.nombre },
                    })
                  }
                >
                  Subir por RRHH
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        data-testid="historial-verificaciones"
        className="rounded-lg bg-white p-4 shadow"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
          Historial de verificaciones en garita
        </h2>
        {detalle.ultimasVerificaciones.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Sin verificaciones registradas.</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="py-1.5 pr-3">Fecha y hora</th>
                  <th className="py-1.5 pr-3">Método</th>
                  <th className="py-1.5 pr-3">IP</th>
                  <th className="py-1.5">Semáforo</th>
                </tr>
              </thead>
              <tbody>
                {detalle.ultimasVerificaciones.map((verificacion) => (
                  <tr
                    key={verificacion.idVerificacion}
                    data-testid="fila-verificacion"
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="py-2 pr-3 text-xs">
                      {formatearFechaHora(verificacion.fechaVerificacion)}
                    </td>
                    <td className="py-2 pr-3 text-xs">{verificacion.metodo}</td>
                    <td className="py-2 pr-3 text-xs">
                      {verificacion.ipVerificador ?? '—'}
                    </td>
                    <td className="py-2">
                      <MarcaSemaforo semaforo={verificacion.estadoVerificado} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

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

      {docVer && <VisorArchivo documento={docVer} onCerrar={() => setDocVer(null)} />}
    </div>
  );
}
