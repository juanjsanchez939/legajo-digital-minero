import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, LogIn, ScanLine, Search, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/apiClient';
import {
  CredencialVerificacion,
  mapearErrorVerificacion,
} from '@/components/garita/CredencialVerificacion';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { VerificacionResponse } from '@/types';

export default function BusquedaDni() {
  const [dni, setDni] = useState('');
  const [resultado, setResultado] = useState<VerificacionResponse | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function buscar(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setResultado(null);

    if (!/^\d{7,8}$/.test(dni)) {
      setError('El DNI debe tener 7 u 8 dígitos.');
      return;
    }

    setBuscando(true);
    try {
      const data = await apiFetch<VerificacionResponse>(
        `/api/verificacion/dni/${dni}`
      );
      setResultado(data);
    } catch (e) {
      setError(mapearErrorVerificacion(e));
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-white/10 bg-mining-950 px-4 py-3.5 text-white">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-blue-100"
              aria-hidden="true"
            >
              <ShieldCheck size={19} strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-white">
                Legajo Minero
              </p>
              <p className="text-xs text-blue-200/80">Control de Garita</p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15"
          >
            <LogIn size={14} strokeWidth={1.75} aria-hidden="true" />
            <span>Acceso personal</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6 sm:py-10">
        <div className="mb-5 flex items-start gap-3">
          <div
            className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-mining-100 bg-mining-50 text-mining-900"
            aria-hidden="true"
          >
            <ScanLine size={20} strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Verificación por DNI
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Búsqueda de contingencia para el control de ingreso en garita.
            </p>
          </div>
        </div>

        <form
          onSubmit={buscar}
          className="rounded-2xl border border-border bg-card p-5 shadow-xs"
          noValidate
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="dni" className="text-sm font-semibold text-foreground">
              DNI
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Input
                id="dni"
                inputMode="numeric"
                maxLength={8}
                placeholder="30123456"
                value={dni}
                onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
                className="h-12 font-mono text-lg tracking-wider tabular-nums md:h-12 md:text-lg"
              />
              <Button
                type="submit"
                size="lg"
                disabled={buscando}
                className="h-12 shrink-0 px-6"
              >
                {buscando ? (
                  <>
                    <Loader2
                      size={17}
                      strokeWidth={1.75}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                    Buscando…
                  </>
                ) : (
                  <>
                    <Search size={17} strokeWidth={1.75} aria-hidden="true" />
                    Verificar
                  </>
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Ingresá el número de documento sin puntos ni espacios.
            </p>
          </div>

          {error && (
            <AlertBanner variant="error" className="mt-4">
              {error}
            </AlertBanner>
          )}
        </form>

        {buscando && (
          <div className="mt-5 overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-xs">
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
        )}

        {resultado && (
          <div className="mt-5">
            <CredencialVerificacion resultado={resultado} />
          </div>
        )}
      </main>
    </div>
  );
}
