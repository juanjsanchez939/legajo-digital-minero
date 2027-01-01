import { useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, FileUp, Loader2, X } from 'lucide-react';
import type { Documento } from '@/types';
import { validarArchivo } from '@/hooks/useDocumentos';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { obtenerHoyEnSanJuan } from '@/lib/semaforo';
import { formatearFecha } from '@/lib/utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export interface DatosCargaDelegada {
  idTipoDocumento: number;
  archivo: File;
  tieneVencimiento: boolean;
  fechaVencimiento?: string;
  descripcion?: string;
}

interface ModalCargaDelegadaProps {
  tipo: { idTipoDocumento: number; nombre: string };
  documentoActual?: Documento;
  onCerrar: () => void;
  onSubir: (datos: DatosCargaDelegada) => Promise<boolean>;
}

type Paso = 'formulario' | 'confirmacion';

export function ModalCargaDelegada({
  tipo,
  documentoActual,
  onCerrar,
  onSubir,
}: ModalCargaDelegadaProps) {
  const hoy = obtenerHoyEnSanJuan();
  const [paso, setPaso] = useState<Paso>('formulario');
  const [sinVencimiento, setSinVencimiento] = useState(
    documentoActual ? !documentoActual.tieneVencimiento : false
  );
  const [fechaVencimiento, setFechaVencimiento] = useState(
    documentoActual?.fechaVencimiento ?? ''
  );
  const [descripcion, setDescripcion] = useState(
    documentoActual?.descripcion ?? ''
  );
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  useEscapeClose(onCerrar, !enviando);

  function validar(): string | null {
    if (!archivo) {
      return 'Seleccioná un archivo para subir.';
    }
    const problema = validarArchivo(archivo);
    if (problema) return problema;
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
    setEnviando(true);
    const ok = await onSubir({
      idTipoDocumento: tipo.idTipoDocumento,
      archivo: archivo!,
      tieneVencimiento: !sinVencimiento,
      fechaVencimiento: sinVencimiento ? undefined : fechaVencimiento,
      descripcion: descripcion.trim() || undefined,
    });
    setEnviando(false);
    if (ok) onCerrar();
    else setPaso('formulario');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-mining-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-xl border border-border bg-card shadow-xl animate-fade-up sm:rounded-xl">
        <div className="h-1 w-full bg-copper-500" aria-hidden="true" />
        <div className="p-5">
        <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-8 shrink-0 items-center justify-center rounded-md border border-copper-400/35 bg-copper-50 text-copper-600"
              aria-hidden="true"
            >
              <FileUp size={17} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                Subir documento por RRHH
              </h2>
              <p className="text-xs text-muted-foreground">{tipo.nombre}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {errorLocal && (
          <AlertBanner variant="error" className="mt-4">
            {errorLocal}
          </AlertBanner>
        )}

        {paso === 'formulario' ? (
          <form onSubmit={revisar} className="mt-4 flex flex-col gap-4" noValidate>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={sinVencimiento}
                onChange={(e) => setSinVencimiento(e.target.checked)}
                className="size-4 cursor-pointer rounded accent-copper-500"
              />
              <span>Documento sin fecha de vencimiento</span>
            </label>

            {!sinVencimiento && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="delegada-fecha"
                  className="text-sm font-medium text-foreground"
                >
                  Fecha de vencimiento
                </label>
                <Input
                  id="delegada-fecha"
                  type="date"
                  min={hoy}
                  value={fechaVencimiento}
                  onChange={(e) => setFechaVencimiento(e.target.value)}
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="delegada-archivo"
                className="text-sm font-medium text-foreground"
              >
                Archivo
              </label>
              <div className="rounded-xl border border-dashed border-input bg-muted/30 p-3">
                <Input
                  id="delegada-archivo"
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
                  className="border-0 bg-transparent p-0 shadow-none"
                />
                {archivo && (
                  <p className="mt-2 truncate font-mono text-xs font-medium text-copper-700">
                    Seleccionado: {archivo.name} ({Math.ceil(archivo.size / 1024)} KB)
                  </p>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                JPG, PNG o PDF · máx. 5 MB · nace validado
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="delegada-descripcion"
                className="text-sm font-medium text-foreground"
              >
                Descripción (opcional)
              </label>
              <Input
                id="delegada-descripcion"
                value={descripcion}
                maxLength={500}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Notas adicionales"
              />
            </div>

            <div className="flex gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={onCerrar}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="copper" className="flex-1">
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
                  {tipo.nombre}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Archivo</dt>
                <dd className="break-all text-right font-medium text-foreground">
                  {archivo
                    ? `${archivo.name} (${Math.ceil(archivo.size / 1024)} KB)`
                    : '—'}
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
                variant="copper"
                className="flex-1"
                disabled={enviando}
                onClick={() => void confirmar()}
              >
                {enviando ? (
                  <Loader2
                    size={15}
                    strokeWidth={1.75}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
                )}
                {enviando ? 'Enviando…' : 'Confirmar carga'}
              </Button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
