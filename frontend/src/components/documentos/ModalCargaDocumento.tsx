import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Documento, TipoDocumento } from '@/types';
import { validarArchivo } from '@/hooks/useDocumentos';
import { obtenerHoyEnSanJuan } from '@/lib/semaforo';
import { formatearFecha } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export interface DatosCarga {
  idTipoDocumento: number;
  archivo: File;
  tieneVencimiento: boolean;
  fechaVencimiento?: string;
  descripcion?: string;
}

export interface DatosRenovacionModal {
  archivo?: File;
  tieneVencimiento?: boolean;
  fechaVencimiento?: string;
  descripcion?: string;
}

interface ModalCargaDocumentoProps {
  tiposDocumento: TipoDocumento[];
  documentoARenovar: Documento | null;
  errorServidor: string | null;
  enviando: boolean;
  onCerrar: () => void;
  onCargar: (datos: DatosCarga) => Promise<boolean>;
  onRenovar: (idDocumento: number, datos: DatosRenovacionModal) => Promise<boolean>;
}

type Paso = 'formulario' | 'confirmacion';

export function ModalCargaDocumento({
  tiposDocumento,
  documentoARenovar,
  errorServidor,
  enviando,
  onCerrar,
  onCargar,
  onRenovar,
}: ModalCargaDocumentoProps) {
  const esRenovacion = documentoARenovar !== null;
  const hoy = obtenerHoyEnSanJuan();

  const [paso, setPaso] = useState<Paso>('formulario');
  const [idTipoDocumento, setIdTipoDocumento] = useState<number>(
    documentoARenovar?.idTipoDocumento ?? tiposDocumento[0]?.idTipoDocumento ?? 0
  );
  const [sinVencimiento, setSinVencimiento] = useState<boolean>(
    documentoARenovar ? !documentoARenovar.tieneVencimiento : false
  );
  const [fechaVencimiento, setFechaVencimiento] = useState<string>(
    documentoARenovar?.fechaVencimiento ?? ''
  );
  const [descripcion, setDescripcion] = useState<string>(
    documentoARenovar?.descripcion ?? ''
  );
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const tipoSeleccionado = tiposDocumento.find(
    (tipo) => tipo.idTipoDocumento === idTipoDocumento
  );

  function validar(): string | null {
    if (!esRenovacion && !archivo) {
      return 'Seleccioná un archivo para subir.';
    }
    if (archivo) {
      const problema = validarArchivo(archivo);
      if (problema) return problema;
    }
    if (!sinVencimiento) {
      if (!fechaVencimiento) {
        return 'Indicá la fecha de vencimiento o marcá "Documento sin fecha de vencimiento".';
      }
      if (fechaVencimiento < hoy) {
        return 'La fecha de vencimiento no puede ser anterior a hoy.';
      }
    }
    return null;
  }

  function revisar(event: FormEvent) {
    event.preventDefault();
    const problema = validar();
    setErrorLocal(problema);
    if (problema) return;
    setPaso('confirmacion');
  }

  async function confirmar() {
    setErrorLocal(null);
    const ok = esRenovacion
      ? await onRenovar(documentoARenovar.idDocumento, {
          archivo: archivo ?? undefined,
          tieneVencimiento: !sinVencimiento,
          fechaVencimiento: sinVencimiento ? undefined : fechaVencimiento,
          descripcion: descripcion.trim() || undefined,
        })
      : await onCargar({
          idTipoDocumento,
          archivo: archivo!,
          tieneVencimiento: !sinVencimiento,
          fechaVencimiento: sinVencimiento ? undefined : fechaVencimiento,
          descripcion: descripcion.trim() || undefined,
        });

    if (ok) {
      onCerrar();
    } else {
      setPaso('formulario');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-xl bg-white p-5 sm:rounded-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#0f2e5a]">
            {esRenovacion ? 'Renovar documento' : 'Cargar documento'}
          </h2>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>

        {(errorLocal || errorServidor) && (
          <div
            role="alert"
            className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {errorLocal ?? errorServidor}
          </div>
        )}

        {paso === 'formulario' ? (
          <form onSubmit={revisar} className="mt-4 flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tipo" className="text-sm font-medium">
                Tipo de documento
              </label>
              <select
                id="tipo"
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
                value={idTipoDocumento}
                disabled={esRenovacion}
                onChange={(e) => setIdTipoDocumento(Number(e.target.value))}
              >
                {tiposDocumento.map((tipo) => (
                  <option key={tipo.idTipoDocumento} value={tipo.idTipoDocumento}>
                    {tipo.nombre}
                    {tipo.obligatorio ? ' (Obligatorio)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={sinVencimiento}
                onChange={(e) => setSinVencimiento(e.target.checked)}
              />
              Documento sin fecha de vencimiento
            </label>

            {!sinVencimiento && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="fecha-vencimiento" className="text-sm font-medium">
                  Fecha de vencimiento
                </label>
                <Input
                  id="fecha-vencimiento"
                  type="date"
                  min={hoy}
                  value={fechaVencimiento}
                  onChange={(e) => setFechaVencimiento(e.target.value)}
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="archivo" className="text-sm font-medium">
                Archivo
              </label>
              <Input
                id="archivo"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-slate-400">
                JPG, PNG o PDF · máx. 5 MB
                {esRenovacion && ' · opcional si solo cambiás datos'}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="descripcion" className="text-sm font-medium">
                Descripción (opcional)
              </label>
              <Input
                id="descripcion"
                value={descripcion}
                maxLength={500}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Notas adicionales"
              />
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={onCerrar}
              >
                Cancelar
              </Button>
              <Button type="submit" className="flex-1 bg-[#0f2e5a]">
                Revisar y confirmar
              </Button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-sm text-slate-600">
              Verificá el resumen antes de enviar:
            </p>

            <dl className="flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Tipo</dt>
                <dd className="text-right font-medium">
                  {tipoSeleccionado?.nombre ?? `Tipo ${idTipoDocumento}`}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Archivo</dt>
                <dd className="break-all text-right font-medium">
                  {archivo ? `${archivo.name} (${Math.ceil(archivo.size / 1024)} KB)` : 'Sin archivo nuevo'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Vencimiento</dt>
                <dd className="text-right font-medium">
                  {sinVencimiento ? 'Sin vencimiento' : formatearFecha(fechaVencimiento)}
                </dd>
              </div>
              {descripcion.trim() && (
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Descripción</dt>
                  <dd className="break-all text-right font-medium">
                    {descripcion.trim()}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={enviando}
                onClick={() => setPaso('formulario')}
              >
                Volver
              </Button>
              <Button
                type="button"
                className="flex-1 bg-[#0f2e5a]"
                disabled={enviando}
                onClick={() => void confirmar()}
              >
                {enviando
                  ? 'Enviando…'
                  : esRenovacion
                    ? 'Confirmar renovación'
                    : 'Confirmar carga'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
