import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';

interface ModalObservarProps {
  onCerrar: () => void;
  onConfirmar: (motivo: string) => Promise<boolean>;
}

export function ModalObservar({ onCerrar, onConfirmar }: ModalObservarProps) {
  const [motivo, setMotivo] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!motivo.trim()) {
      setErrorLocal('El motivo es obligatorio.');
      return;
    }
    setErrorLocal(null);
    setEnviando(true);
    const ok = await onConfirmar(motivo.trim());
    setEnviando(false);
    if (ok) onCerrar();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-t-xl bg-white p-5 sm:rounded-xl">
        <h2 className="text-base font-semibold text-[#0f2e5a]">Observar documento</h2>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4" noValidate>
          {errorLocal && (
            <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {errorLocal}
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="observar-motivo" className="text-sm font-medium">
              Motivo de la observación
            </label>
            <textarea
              id="observar-motivo"
              maxLength={500}
              rows={4}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="Ej.: archivo ilegible, falta firma"
            />
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" className="flex-1" onClick={onCerrar}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1 bg-red-600 hover:bg-red-700" disabled={enviando}>
              {enviando ? 'Enviando…' : 'Confirmar observación'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
