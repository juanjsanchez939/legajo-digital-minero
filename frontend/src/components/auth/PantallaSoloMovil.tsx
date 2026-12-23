import { useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Building2,
  Check,
  Copy,
  Download,
  MessageCircle,
  ScanLine,
  ShieldCheck,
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
  'Iniciá sesión para llevar tu legajo y QR siempre disponibles, incluso sin señal.',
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
        {/* Marca institucional */}
        <div className="mb-6 flex items-center justify-center gap-3">
          <div
            className="flex size-11 items-center justify-center rounded-xl border border-white/15 bg-mining-700/45 text-blue-100"
            aria-hidden="true"
          >
            <ShieldCheck size={24} strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight text-white">
              Legajo Digital Minero
            </p>
            <p className="text-xs text-blue-200/80">
              San Juan · Portal de Empleados (PWA Móvil)
            </p>
          </div>
        </div>

        {/* Tarjeta principal */}
        <main className="overflow-hidden rounded-2xl border border-white/15 bg-card text-foreground shadow-2xl">
          <div className="grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr]">
            {/* Columna informativa y acciones */}
            <div className="flex flex-col justify-between gap-6 p-7 md:p-8">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-mining-100 bg-mining-50 px-3 py-1 text-xs font-semibold text-mining-900">
                  <Smartphone size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Acceso exclusivo móvil</span>
                </span>

                <div className="space-y-2">
                  <h1 className="text-2xl font-bold tracking-tight text-foreground">
                    Por favor, ingresá desde la app móvil
                  </h1>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    El portal de empleados está diseñado exclusivamente para teléfonos
                    celulares para llevar tu credencial QR, cargar certificados con cámara y
                    operar sin señal en alta montaña.
                  </p>
                </div>

                {/* Acciones para pasar al celular */}
                <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                  <a
                    href={urlWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-signal-green px-4 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-signal-green/90 active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-signal-green/40 focus-visible:outline-none"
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

              {/* Pasos de instalación PWA */}
              <div className="rounded-xl border border-border bg-muted/60 p-4">
                <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-mining-900">
                  <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Cómo instalarla en tu celular</span>
                </p>
                <ol className="space-y-1.5 text-xs leading-relaxed text-muted-foreground">
                  {PASOS_INSTALACION.map((paso, idx) => (
                    <li key={paso} className="flex items-start gap-2">
                      <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-mining-900 text-[10px] font-bold text-white tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{paso}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Columna QR escaneable */}
            <div className="flex flex-col items-center justify-center gap-4 border-t border-border bg-mining-50/70 p-7 text-center md:border-t-0 md:border-l md:p-8">
              <div className="rounded-2xl border border-border bg-white p-4 shadow-sm">
                <QRCodeSVG
                  value={enlaceDestino}
                  size={176}
                  level="M"
                  includeMargin={false}
                  aria-label="Código QR para abrir la app móvil"
                />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-mining-950">
                  Escaneá con tu celular
                </p>
                <p className="max-w-[220px] text-xs text-muted-foreground">
                  Apuntá la cámara de tu teléfono para abrir e instalar la aplicación al
                  instante.
                </p>
              </div>
              <code className="max-w-full truncate rounded-md border border-border bg-white px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
                {enlaceDestino}
              </code>
            </div>
          </div>

          {/* Pie de derivación a RRHH y Garita */}
          <footer className="flex flex-col items-center justify-between gap-3 border-t border-border bg-slate-50 px-7 py-4 text-xs text-muted-foreground sm:flex-row">
            <span>¿Sos de Recursos Humanos o Control de Garita?</span>
            <div className="flex items-center gap-4">
              <Link
                to="/admin/login"
                className="inline-flex items-center gap-1.5 font-semibold text-mining-800 transition-colors hover:text-mining-950 hover:underline"
              >
                <Building2 size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Acceso RRHH</span>
              </Link>
              <span className="text-border" aria-hidden="true">
                |
              </span>
              <Link
                to="/garita"
                className="inline-flex items-center gap-1.5 font-semibold text-mining-800 transition-colors hover:text-mining-950 hover:underline"
              >
                <ScanLine size={14} strokeWidth={1.75} aria-hidden="true" />
                <span>Control de Garita</span>
              </Link>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
