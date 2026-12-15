import type { ReactNode } from 'react';
import { FileCheck2, QrCode, ShieldCheck, WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: 'sm' | 'md';
}

const PILARES = [
  {
    icon: QrCode,
    titulo: 'Verificación instantánea en garita',
    detalle: 'Semáforo de aptitud y credencial QR sin exponer archivos privados.',
  },
  {
    icon: WifiOff,
    titulo: 'Disponible sin señal en alta montaña',
    detalle: 'Consulta offline con recálculo local de vencimientos y reloj vivo.',
  },
  {
    icon: FileCheck2,
    titulo: 'Auditoría documental centralizada',
    detalle: 'Control proactivo de vencimientos y validación por Recursos Humanos.',
  },
];

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'sm',
}: AuthShellProps) {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Panel institucional izquierdo (escritorio) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-mining-950 p-10 text-white lg:flex xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(37,99,235,0.22),transparent_48%),radial-gradient(circle_at_85%_85%,rgba(29,79,146,0.25),transparent_50%)]"
        />

        <div className="relative flex items-center gap-3">
          <div
            className="flex size-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-100"
            aria-hidden="true"
          >
            <ShieldCheck size={24} strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight text-white">
              Legajo Digital Minero
            </p>
            <p className="text-xs text-blue-200/80">
              San Juan · Acreditación de personal
            </p>
          </div>
        </div>

        <div className="relative my-auto max-w-md space-y-6 py-10">
          <div className="space-y-3">
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
              Tu acreditación minera, siempre lista en el bolsillo.
            </h2>
            <p className="text-sm leading-relaxed text-blue-100/80">
              Centralizá certificados obligatorios, recibí avisos antes del
              vencimiento y acreditá tu aptitud en garita en segundos.
            </p>
          </div>

          <ul className="space-y-3.5">
            {PILARES.map(({ icon: Icono, titulo, detalle }) => (
              <li
                key={titulo}
                className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5"
              >
                <div
                  className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-200"
                  aria-hidden="true"
                >
                  <Icono size={16} strokeWidth={1.75} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{titulo}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-blue-200/80">
                    {detalle}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-blue-200/65">
          Protección de datos personales · Ley 25.326
        </p>
      </aside>

      {/* Panel derecho de formulario + header móvil */}
      <div className="flex min-h-screen flex-col">
        <header className="flex items-center justify-center gap-2.5 bg-mining-950 px-4 py-4 text-white lg:hidden">
          <div
            className="flex size-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-blue-100"
            aria-hidden="true"
          >
            <ShieldCheck size={18} strokeWidth={1.75} />
          </div>
          <span className="text-base font-bold tracking-tight">
            Legajo Minero
          </span>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
          <div
            className={cn(
              'w-full animate-fade-up',
              maxWidth === 'md' ? 'max-w-lg' : 'max-w-md'
            )}
          >
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
              <div className="mb-6 space-y-1">
                <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {subtitle}
                  </p>
                )}
              </div>

              {children}
            </div>

            {footer && <div className="mt-4">{footer}</div>}
          </div>
        </main>
      </div>
    </div>
  );
}
