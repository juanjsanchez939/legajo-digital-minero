import { useState } from 'react';
import type { FormEvent } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface ModalObservarProps {
  onCerrar: () => void;
  onConfirmar: (motivo: string) => Promise<boolean>;
}

export function ModalObservar({ onCerrar, onConfirmar }: ModalObservarProps) {
  const [motivo, setMotivo] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  useEscapeClose(onCerrar, !enviando);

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
      className="fixed inset-0 z-50 flex items-end justify-center bg-mining-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-xl border border-border bg-card shadow-xl animate-fade-up sm:rounded-xl">
        <div className="bg-safety-stripe h-1 w-full" aria-hidden="true" />
        <div className="p-5">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-8 items-center justify-center rounded-md border border-signal-red-border bg-signal-red-soft text-signal-red"
              aria-hidden="true"
            >
              <AlertTriangle size={17} strokeWidth={1.75} />
            </div>
            <h2 className="font-display text-base font-bold text-foreground">
              Observar documento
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
            <label
              htmlFor="observar-motivo"
              className="text-sm font-medium text-foreground"
            >
              Motivo de la observación
            </label>
            <Textarea
              id="observar-motivo"
              maxLength={500}
              rows={4}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej.: archivo ilegible, falta firma"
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
            <Button
              type="submit"
              variant="destructive"
              className="flex-1"
              disabled={enviando}
            >
              {enviando && (
                <Loader2
                  size={15}
                  strokeWidth={1.75}
                  className="animate-spin"
                  aria-hidden="true"
                />
              )}
              {enviando ? 'Enviando…' : 'Confirmar observación'}
            </Button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}
