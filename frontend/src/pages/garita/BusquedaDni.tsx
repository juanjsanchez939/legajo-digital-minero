import { lazy, Suspense, useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  Loader2,
  LogIn,
  QrCode,
  RotateCcw,
  ScanLine,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch } from '@/lib/apiClient';
import {
  CredencialVerificacion,
  mapearErrorVerificacion,
} from '@/components/garita/CredencialVerificacion';
import { RelojVivo } from '@/components/layout/RelojVivo';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import type { VerificacionResponse } from '@/types';

const ModalEscanerQr = lazy(() =>
  import('@/components/garita/ModalEscanerQr').then((m) => ({
    default: m.ModalEscanerQr,
  }))
);

export default function BusquedaDni() {
  const [dni, setDni] = useState('');
  const [resultado, setResultado] = useState<VerificacionResponse | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [escanerAbierto, setEscanerAbierto] = useState(false);

  async function buscarPorDni(event: FormEvent) {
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

  async function verificarPorQrToken(qrToken: string) {
    setEscanerAbierto(false);
    setError(null);
    setResultado(null);
    setBuscando(true);
    try {
      const data = await apiFetch<VerificacionResponse>(
        `/api/verificacion/qr/${encodeURIComponent(qrToken)}`
      );
      setResultado(data);
    } catch (e) {
      setError(mapearErrorVerificacion(e));
    } finally {
      setBuscando(false);
    }
  }

  function limpiarConsulta() {
    setResultado(null);
    setError(null);
    setDni('');
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Cabecera institucional de Garita con reloj vivo de San Juan */}
      <header className="bg-console-grid border-b border-white/10 bg-mining-950 px-4 py-3.5 text-white">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-copper-400/40 bg-copper-500/15 text-copper-400"
              aria-hidden="true"
            >
              <ShieldCheck size={19} strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-display truncate text-sm font-bold leading-tight text-white">
                Legajo Minero
              </p>
              <p className="truncate text-xs text-stone-400">
                Puesto de Control de Garita — San Juan
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <RelojVivo
              conPulso
              className="hidden rounded-md border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-xs font-medium text-stone-200 sm:inline-flex"
            />
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-white/15"
            >
              <LogIn size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Acceso personal</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-6 sm:py-8">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-copper-400/35 bg-copper-50 text-copper-600"
              aria-hidden="true"
            >
              <ScanLine size={20} strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Control de ingreso en garita
              </h1>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Escaneá el código QR del operario o buscá por DNI en contingencia.
              </p>
            </div>
          </div>
        </div>

        {/* Tarjeta dual: Escáner QR protagonista + Búsqueda manual por DNI */}
        <section className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="bg-safety-stripe h-1 w-full" aria-hidden="true" />
          {/* Bloque principal: Escanear QR */}
          <div className="bg-console-grid bg-mining-950 p-5 text-white">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-copper-400/40 bg-copper-500/15 text-copper-400"
                  aria-hidden="true"
                >
                  <QrCode size={22} strokeWidth={1.75} />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-white">
                    Verificación rápida por QR
                  </p>
                  <p className="text-xs text-stone-400">
                    Abrí la cámara para leer la credencial digital
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="copper"
                size="lg"
                disabled={buscando}
                onClick={() => setEscanerAbierto(true)}
                className="h-12 shrink-0 px-5 text-sm font-semibold"
              >
                <Camera size={18} strokeWidth={1.75} aria-hidden="true" />
                <span>Escanear QR</span>
              </Button>
            </div>
          </div>

          {/* Bloque alternativo: Búsqueda por DNI */}
          <form onSubmit={buscarPorDni} className="p-5" noValidate>
            <div className="flex flex-col gap-2">
              <label
                htmlFor="dni"
                className="text-sm font-semibold text-foreground"
              >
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
        </section>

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
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                Resultado de verificación
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEscanerAbierto(true)}
                >
                  <Camera size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Escanear otro</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={limpiarConsulta}
                >
                  <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Limpiar</span>
                </Button>
              </div>
            </div>
            <CredencialVerificacion resultado={resultado} />
          </div>
        )}
      </main>

      {escanerAbierto && (
        <Suspense fallback={null}>
          <ModalEscanerQr
            onCerrar={() => setEscanerAbierto(false)}
            onDetectado={(token) => void verificarPorQrToken(token)}
          />
        </Suspense>
      )}
    </div>
  );
}
