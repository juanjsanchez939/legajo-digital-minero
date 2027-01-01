import { useState } from 'react';
import type { FormEvent } from 'react';
import { Bell, Loader2, Send, X } from 'lucide-react';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface ModalNotificarProps {
  onCerrar: () => void;
  onEnviar: (mensaje: string) => Promise<boolean>;
}

export function ModalNotificar({ onCerrar, onEnviar }: ModalNotificarProps) {
  const [mensaje, setMensaje] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  useEscapeClose(onCerrar, !enviando);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!mensaje.trim()) {
      setErrorLocal('Escribí un mensaje.');
      return;
    }
    setErrorLocal(null);
    setEnviando(true);
    const ok = await onEnviar(mensaje.trim());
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
        <div className="h-1 w-full bg-copper-500" aria-hidden="true" />
        <div className="p-5">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-8 items-center justify-center rounded-md border border-copper-400/35 bg-copper-50 text-copper-600"
              aria-hidden="true"
            >
              <Bell size={17} strokeWidth={1.75} />
            </div>
            <h2 className="font-display text-base font-bold text-foreground">
              Enviar notificación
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
              htmlFor="notificar-mensaje"
              className="text-sm font-medium text-foreground"
            >
              Mensaje
            </label>
            <Textarea
              id="notificar-mensaje"
              maxLength={1000}
              rows={4}
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder="Escribí un mensaje para el trabajador"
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
            <Button type="submit" variant="copper" className="flex-1" disabled={enviando}>
              {enviando ? (
                <Loader2
                  size={15}
                  strokeWidth={1.75}
                  className="animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Send size={15} strokeWidth={1.75} aria-hidden="true" />
              )}
              {enviando ? 'Enviando…' : 'Enviar'}
            </Button>
          </div>
        </form>
        </div>
      </div>
    </div>
  );
}
