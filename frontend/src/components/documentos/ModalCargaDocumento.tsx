import { useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, FileUp, Loader2, X } from 'lucide-react';
import type { Documento, TipoDocumento } from '@/types';
import { validarArchivo } from '@/hooks/useDocumentos';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { obtenerHoyEnSanJuan } from '@/lib/semaforo';
import { formatearFecha } from '@/lib/utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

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
  useEscapeClose(onCerrar, !enviando);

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-mining-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-card p-5 shadow-xl animate-fade-up sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-8 items-center justify-center rounded-lg bg-mining-50 text-mining-900"
              aria-hidden="true"
            >
              <FileUp size={17} strokeWidth={1.75} />
            </div>
            <h2 className="text-base font-semibold text-foreground">
              {esRenovacion ? 'Renovar documento' : 'Cargar documento'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {(errorLocal || errorServidor) && (
          <AlertBanner variant="error" className="mt-4">
            {errorLocal ?? errorServidor}
          </AlertBanner>
        )}

        {paso === 'formulario' ? (
          <form onSubmit={revisar} className="mt-4 flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="tipo" className="text-sm font-medium text-foreground">
                Tipo de documento
              </label>
              <Select
                id="tipo"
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
              </Select>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={sinVencimiento}
                onChange={(e) => setSinVencimiento(e.target.checked)}
                className="size-4 cursor-pointer rounded accent-mining-900"
              />
              <span>Documento sin fecha de vencimiento</span>
            </label>

            {!sinVencimiento && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="fecha-vencimiento"
                  className="text-sm font-medium text-foreground"
                >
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
              <label htmlFor="archivo" className="text-sm font-medium text-foreground">
                Archivo
              </label>
              <div className="rounded-xl border border-dashed border-input bg-muted/30 p-3 transition-colors hover:border-mining-700/50">
                <Input
                  id="archivo"
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                  className="border-0 bg-transparent p-0 shadow-none"
                />
                {archivo && (
                  <p className="mt-2 truncate text-xs font-medium text-mining-800">
                    Seleccionado: {archivo.name} ({Math.ceil(archivo.size / 1024)} KB)
                  </p>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                JPG, PNG o PDF · máx. 5 MB
                {esRenovacion && ' · opcional si solo cambiás datos'}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="descripcion"
                className="text-sm font-medium text-foreground"
              >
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

            <div className="flex gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={onCerrar}
              >
                Cancelar
              </Button>
              <Button type="submit" className="flex-1">
                Revisar y confirmar
              </Button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Verificá el resumen antes de enviar:
            </p>

            <dl className="flex flex-col gap-2.5 rounded-xl border border-border bg-muted/40 p-3.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Tipo</dt>
                <dd className="text-right font-semibold text-foreground">
                  {tipoSeleccionado?.nombre ?? `Tipo ${idTipoDocumento}`}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Archivo</dt>
                <dd className="break-all text-right font-medium text-foreground">
                  {archivo
                    ? `${archivo.name} (${Math.ceil(archivo.size / 1024)} KB)`
                    : 'Sin archivo nuevo'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Vencimiento</dt>
                <dd className="text-right font-medium text-foreground tabular-nums">
                  {sinVencimiento
                    ? 'Sin vencimiento'
                    : formatearFecha(fechaVencimiento)}
                </dd>
              </div>
              {descripcion.trim() && (
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Descripción</dt>
                  <dd className="break-all text-right font-medium text-foreground">
                    {descripcion.trim()}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex gap-2.5">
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
                className="flex-1"
                disabled={enviando}
                onClick={() => void confirmar()}
              >
                {enviando ? (
                  <>
                    <Loader2
                      size={15}
                      strokeWidth={1.75}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                    Enviando…
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                    {esRenovacion ? 'Confirmar renovación' : 'Confirmar carga'}
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
