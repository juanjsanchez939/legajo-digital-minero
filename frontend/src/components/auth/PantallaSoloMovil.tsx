import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Check,
  Copy,
  Download,
  HardHat,
  MessageCircle,
  ScanLine,
  Smartphone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PantallaSoloMovilProps {
  /** URL destino para abrir la PWA en el celular (por defecto origen actual + /login). */
  urlApp?: string;
}

const PASOS_INSTALACION = [
  'Abrí el enlace desde el navegador de tu celular (Chrome o Safari).',
  'Tocá «Instalar app» o «Agregar a pantalla de inicio».',
  'Iniciá sesión para llevar tu legajo y QR disponibles incluso sin señal en cordillera.',
];

function obtenerUrlApp(): string {
  if (typeof window === 'undefined') return '/login';
  return `${window.location.origin}/login`;
}

export function PantallaSoloMovil({ urlApp }: PantallaSoloMovilProps) {
  const [copiado, setCopiado] = useState(false);
  const enlaceDestino = urlApp ?? obtenerUrlApp();
  const mensajeWhatsapp = `Ingresá e instalá la app de Legajo Digital Minero desde tu celular: ${enlaceDestino}`;
  const urlWhatsapp = `https://wa.me/?text=${encodeURIComponent(mensajeWhatsapp)}`;

  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(enlaceDestino);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Fallback silencioso si el navegador restringe el portapapeles
    }
  }

  return (
    <div className="bg-console-grid flex min-h-screen flex-col items-center justify-center bg-mining-950 px-6 py-10 text-white">
      <div className="w-full max-w-3xl animate-fade-up">
        {/* Identidad institucional minera */}
        <div className="mb-6 flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div
              className="flex size-10 items-center justify-center rounded-lg border border-copper-400/40 bg-copper-500/15 text-copper-400"
              aria-hidden="true"
            >
              <HardHat size={21} strokeWidth={1.75} />
            </div>
            <div>
              <p className="font-display text-base font-bold tracking-tight text-white">
                Legajo Digital Minero
              </p>
              <p className="text-xs text-stone-400">
                Operaciones San Juan — Credencial móvil de campo
              </p>
            </div>
          </div>

          <span className="hidden rounded-md border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-xs text-stone-300 sm:inline-block">
            PWA Offline-First
          </span>
        </div>

        {/* Credencial / Estación de transferencia a móvil */}
        <main className="overflow-hidden rounded-xl border border-white/15 bg-card text-foreground shadow-2xl">
          <div className="bg-safety-stripe h-1.5 w-full" aria-hidden="true" />

          <div className="grid grid-cols-1 md:grid-cols-[1.18fr_0.82fr]">
            {/* Columna izquierda: mensaje directo y acciones */}
            <div className="flex flex-col justify-between gap-6 p-7 md:p-8">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-md border border-copper-400/40 bg-copper-50 px-2.5 py-1 text-xs font-semibold text-copper-700">
                  <Smartphone size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Acceso exclusivo móvil</span>
                </span>

                <div className="space-y-2">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.65rem]">
                    Por favor, ingresá desde la app móvil
                  </h1>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    La billetera del trabajador se utiliza únicamente desde el teléfono
                    celular para presentar tu QR en garita, fotografiar certificados y
                    consultar tu aptitud sin señal en alta montaña.
                  </p>
                </div>

                {/* Acciones para pasar el enlace al teléfono */}
                <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                  <a
                    href={urlWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-signal-green px-4 text-sm font-semibold text-white shadow-2xs transition-all duration-150 hover:bg-signal-green/90 active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-signal-green/40 focus-visible:outline-none"
                  >
                    <MessageCircle size={17} strokeWidth={1.75} aria-hidden="true" />
                    <span>Enviar link por WhatsApp</span>
                  </a>

                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => void copiarEnlace()}
                    className="h-11 shrink-0"
                  >
                    {copiado ? (
                      <>
                        <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>Enlace copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Guía breve de instalación */}
              <div className="rounded-lg border border-border bg-mining-50/80 p-4">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Download
                    size={14}
                    strokeWidth={1.75}
                    className="text-copper-600"
                    aria-hidden="true"
                  />
                  <span>Instalación rápida en tu teléfono</span>
                </p>
                <ol className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                  {PASOS_INSTALACION.map((paso, idx) => (
                    <li key={paso} className="flex items-start gap-2">
                      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm bg-mining-950 font-mono text-[10px] font-semibold text-copper-400 tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{paso}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Columna derecha: Estación de escaneo QR con marcas de encuadre */}
            <div className="flex flex-col items-center justify-center gap-4 border-t border-border bg-mining-50 p-7 text-center md:border-t-0 md:border-l md:p-8">
              <div className="relative rounded-xl border border-border bg-white p-4 shadow-xs">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-1 -left-1 size-3 border-t-2 border-l-2 border-copper-500"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-1 -right-1 size-3 border-t-2 border-r-2 border-copper-500"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 -left-1 size-3 border-b-2 border-l-2 border-copper-500"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1 -right-1 size-3 border-b-2 border-r-2 border-copper-500"
                />
                <QRCodeSVG
                  value={enlaceDestino}
                  size={176}
                  level="M"
                  includeMargin={false}
                  aria-label="Código QR para abrir la app móvil"
                />
              </div>
              <div className="space-y-1">
                <p className="font-display text-sm font-bold text-foreground">
                  Escaneá con tu celular
                </p>
                <p className="max-w-[220px] text-xs text-muted-foreground">
                  Apuntá la cámara de tu teléfono para abrir e instalar la aplicación.
                </p>
              </div>
              <code className="max-w-full truncate rounded-md border border-border bg-white px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
                {enlaceDestino}
              </code>
            </div>
          </div>

          {/* Derivación operativa a RRHH y Garita */}
          <footer className="flex flex-col items-center justify-between gap-3 border-t border-border bg-card px-7 py-3.5 text-xs text-muted-foreground sm:flex-row">
            <span>¿Ingresás a gestión de personal o puesto de control?</span>
            <div className="flex items-center gap-4">
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 font-semibold text-foreground transition-colors hover:text-copper-600 hover:underline"
              >
                <Building2
                  size={14}
                  strokeWidth={1.75}
                  className="text-copper-600"
                  aria-hidden="true"
                />
                <span>Acceso RRHH</span>
              </Link>
              <span className="text-border" aria-hidden="true">
                /
              </span>
              <Link
                to="/garita"
                className="inline-flex items-center gap-1.5 font-semibold text-foreground transition-colors hover:text-copper-600 hover:underline"
              >
                <ScanLine
                  size={14}
                  strokeWidth={1.75}
                  className="text-copper-600"
                  aria-hidden="true"
                />
                <span>Control de Garita</span>
              </Link>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
