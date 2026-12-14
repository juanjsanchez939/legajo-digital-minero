import { useState } from 'react';
import type { FormEvent } from 'react';
import type { TipoDocumentoAdmin } from '@/types';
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nombreLimpio = nombre.trim();
    if (nombreLimpio.length < 3 || nombreLimpio.length > 100) {
      setErrorLocal('El nombre es obligatorio y debe tener entre 3 y 100 caracteres.');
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-t-xl bg-white p-5 sm:rounded-xl">
        <h2 className="text-base font-semibold text-[#0f2e5a]">
          {esEdicion ? 'Editar tipo de documento' : 'Nuevo tipo de documento'}
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4" noValidate>
          {errorLocal && (
            <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorLocal}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="tipo-nombre" className="text-sm font-medium">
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
            <label htmlFor="tipo-descripcion" className="text-sm font-medium">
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
            <label htmlFor="tipo-dias" className="text-sm font-medium">
              Días de aviso
            </label>
            <Input
              id="tipo-dias"
              type="number"
              min={0}
              max={365}
              value={diasAviso}
              onChange={(e) => setDiasAviso(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={obligatorio}
              onChange={(e) => setObligatorio(e.target.checked)}
            />
            Obligatorio
          </label>

          {esEdicion && (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
              />
              Activo
            </label>
          )}

          <div className="flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1 bg-[#0f2e5a]" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
