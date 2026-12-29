import { useState } from 'react';
import type { FormEvent } from 'react';
import { FileCog, Loader2, Save, X } from 'lucide-react';
import type { TipoDocumentoAdmin } from '@/types';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export interface DatosTipoDocumento {
  nombre: string;
  descripcion?: string;
  obligatorio: boolean;
  diasAviso: number;
  activo: boolean;
}

interface ModalTipoDocumentoProps {
  tipo?: TipoDocumentoAdmin;
  onCerrar: () => void;
  onGuardar: (datos: DatosTipoDocumento) => Promise<boolean>;
}

export function ModalTipoDocumento({
  tipo,
  onCerrar,
  onGuardar,
}: ModalTipoDocumentoProps) {
  const esEdicion = tipo !== undefined;
  const [nombre, setNombre] = useState(tipo?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(tipo?.descripcion ?? '');
  const [obligatorio, setObligatorio] = useState(tipo?.obligatorio ?? true);
  const [diasAviso, setDiasAviso] = useState(String(tipo?.diasAviso ?? 15));
  const [activo, setActivo] = useState(tipo?.activo ?? true);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEscapeClose(onCerrar, !guardando);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nombreLimpio = nombre.trim();
    if (nombreLimpio.length < 3 || nombreLimpio.length > 100) {
      setErrorLocal(
        'El nombre es obligatorio y debe tener entre 3 y 100 caracteres.'
      );
      return;
    }
    const dias = Number(diasAviso);
    if (!Number.isFinite(dias) || dias < 0 || dias > 365) {
      setErrorLocal('Los días de aviso deben estar entre 0 y 365.');
      return;
    }
    setErrorLocal(null);
    setGuardando(true);
    const ok = await onGuardar({
      nombre: nombreLimpio,
      descripcion: descripcion.trim() || undefined,
      obligatorio,
      diasAviso: Math.trunc(dias),
      activo,
    });
    setGuardando(false);
    if (ok) onCerrar();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-mining-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="overflow-hidden rounded-t-xl border border-border bg-card shadow-xl animate-fade-up sm:w-full sm:max-w-md sm:rounded-xl">
        <div className="h-1 w-full bg-copper-500" aria-hidden="true" />
        <div className="p-5">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-8 items-center justify-center rounded-md border border-copper-400/35 bg-copper-50 text-copper-600"
              aria-hidden="true"
            >
              <FileCog size={17} strokeWidth={1.75} />
            </div>
            <h2 className="font-display text-base font-bold text-foreground">
              {esEdicion ? 'Editar tipo de documento' : 'Nuevo tipo de documento'}
            </h2>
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

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4" noValidate>
          {errorLocal && <AlertBanner variant="error">{errorLocal}</AlertBanner>}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="tipo-nombre" className="text-sm font-medium text-foreground">
              Nombre
            </label>
            <Input
              id="tipo-nombre"
              value={nombre}
              maxLength={100}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="tipo-descripcion"
              className="text-sm font-medium text-foreground"
            >
              Descripción (opcional)
            </label>
            <Input
              id="tipo-descripcion"
              value={descripcion}
              maxLength={255}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="tipo-dias" className="text-sm font-medium text-foreground">
              Días de aviso
            </label>
            <Input
              id="tipo-dias"
              type="number"
              min={0}
              max={365}
              value={diasAviso}
              onChange={(e) => setDiasAviso(e.target.value)}
              className="font-mono tabular-nums"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={obligatorio}
                onChange={(e) => setObligatorio(e.target.checked)}
                className="size-4 cursor-pointer rounded accent-copper-500"
              />
              <span>Obligatorio</span>
            </label>

            {esEdicion && (
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={activo}
                  onChange={(e) => setActivo(e.target.checked)}
                  className="size-4 cursor-pointer rounded accent-copper-500"
                />
                <span>Activo</span>
              </label>
            )}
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
            <Button type="submit" variant="copper" className="flex-1" disabled={guardando}>
              {guardando ? (
                <Loader2
                  size={15}
                  strokeWidth={1.75}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Save size={15} strokeWidth={1.75} aria-hidden="true" />
              )}
              {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}
