import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Documento } from '@/types';
import { validarArchivo } from '@/hooks/useDocumentos';
import { obtenerHoyEnSanJuan } from '@/lib/semaforo';
import { formatearFecha } from '@/lib/utils';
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
  const [descripcion, setDescripcion] = useState(documentoActual?.descripcion ?? '');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-xl bg-white p-5 sm:rounded-xl">
        <h2 className="text-base font-semibold text-[#0f2e5a]">
          Subir documento por RRHH
        </h2>
        <p className="text-sm text-slate-500">{tipo.nombre}</p>

        {errorLocal && (
          <div role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorLocal}
          </div>
        )}

        {paso === 'formulario' ? (
          <form onSubmit={revisar} className="mt-4 flex flex-col gap-4" noValidate>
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
                <label htmlFor="delegada-fecha" className="text-sm font-medium">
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
              <label htmlFor="delegada-archivo" className="text-sm font-medium">
                Archivo
              </label>
              <Input
                id="delegada-archivo"
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-slate-400">JPG, PNG o PDF · máx. 5 MB</p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="delegada-descripcion" className="text-sm font-medium">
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

            <div className="flex gap-3">
              <Button type="button" variant="outline" className="flex-1" onClick={onCerrar}>
                Cancelar
              </Button>
              <Button type="submit" className="flex-1 bg-[#0f2e5a]">
                Revisar y confirmar
              </Button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <p className="text-sm text-slate-600">Verificá el resumen antes de enviar:</p>
            <dl className="flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Tipo</dt>
                <dd className="text-right font-medium">{tipo.nombre}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Archivo</dt>
                <dd className="break-all text-right font-medium">
                  {archivo ? `${archivo.name} (${Math.ceil(archivo.size / 1024)} KB)` : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Vencimiento</dt>
                <dd className="text-right font-medium">
                  {sinVencimiento ? 'Sin vencimiento' : formatearFecha(fechaVencimiento)}
                </dd>
              </div>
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
                {enviando ? 'Enviando…' : 'Confirmar carga'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
