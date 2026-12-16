import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QrCode, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/apiClient';
import {
  CredencialVerificacion,
  mapearErrorVerificacion,
} from '@/components/garita/CredencialVerificacion';
import { RelojVivo } from '@/components/layout/RelojVivo';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Skeleton } from '@/components/ui/skeleton';
import type { VerificacionResponse } from '@/types';

export default function Verificacion() {
  const { qrToken } = useParams();
  const [resultado, setResultado] = useState<VerificacionResponse | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    void (async () => {
      try {
        const data = await apiFetch<VerificacionResponse>(
          `/api/verificacion/qr/${qrToken}`
        );
        if (!cancelado) setResultado(data);
      } catch (e) {
        if (!cancelado) setError(mapearErrorVerificacion(e));
      } finally {
        if (!cancelado) setCargando(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [qrToken]);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="bg-console-grid border-b border-white/10 bg-mining-950 px-4 py-3.5 text-white shadow-sm">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-mining-700/45 text-blue-100"
              aria-hidden="true"
            >
              <ShieldCheck size={19} strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold leading-tight text-white">
                Legajo Minero — Verificación
              </h1>
              <p className="truncate text-xs text-blue-200/80">
                Credencial pública de acreditación
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <RelojVivo
              conPulso
              className="hidden rounded-full border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-xs font-medium text-blue-50 sm:inline-flex"
            />
            <Link
              to="/garita"
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15"
            >
              <QrCode size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Escanear / DNI</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-6 sm:py-10">
        {cargando ? (
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <p className="mb-4 text-center text-sm font-medium text-muted-foreground">
              Verificando credencial…
            </p>
            <Skeleton className="h-16 w-full rounded-xl" />
            <div className="mt-4 flex items-center gap-4">
              <Skeleton className="size-16 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-44" />
                <Skeleton className="h-4 w-28" />
              </div>
            </div>
            <Skeleton className="mt-5 h-28 w-full rounded-xl" />
          </div>
        ) : error ? (
          <div className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
            <AlertBanner variant="error" title="No se pudo verificar">
              {error}
            </AlertBanner>
            <div className="text-center">
              <Link
                to="/garita"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-mining-800 hover:text-mining-950 hover:underline"
              >
                <QrCode size={15} strokeWidth={1.75} aria-hidden="true" />
                Ir al control de garita
              </Link>
            </div>
          </div>
        ) : (
          resultado && <CredencialVerificacion resultado={resultado} />
        )}
      </main>
    </div>
  );
}
