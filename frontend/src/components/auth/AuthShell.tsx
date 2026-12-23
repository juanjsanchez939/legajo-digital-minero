import type { ReactNode } from 'react';
import {
  Building2,
  DatabaseBackup,
  FileCheck2,
  HardHat,
  QrCode,
  Users,
  WifiOff,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: 'sm' | 'md';
  variant?: 'trabajador' | 'rrhh';
}

const PILARES_TRABAJADOR = [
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
    titulo: 'Control de tus certificados',
    detalle: 'Alertas anticipadas de vencimiento y carga rápida desde tu celular.',
  },
];

const PILARES_RRHH = [
  {
    icon: Users,
    titulo: 'Padrón operativo en tiempo real',
    detalle: 'Monitoreo del semáforo de aptitud, filtros rápidos y exportación CSV/PDF.',
  },
  {
    icon: FileCheck2,
    titulo: 'Auditoría documental 360°',
    detalle: 'Validación, observaciones con aviso automático y carga delegada.',
  },
  {
    icon: DatabaseBackup,
    titulo: 'Trazabilidad y copias de seguridad',
    detalle: 'Historial de verificaciones en garita y respaldos verificables.',
  },
];

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'sm',
  variant = 'trabajador',
}: AuthShellProps) {
  const esRrhh = variant === 'rrhh';
  const pilares = esRrhh ? PILARES_RRHH : PILARES_TRABAJADOR;
  const BadgeIcon = esRrhh ? Building2 : HardHat;

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Panel institucional izquierdo (Basalto Cordillerano + Cobre) */}
      <aside className="bg-console-grid relative hidden flex-col justify-between overflow-hidden border-r border-white/10 bg-mining-950 p-10 text-white lg:flex xl:p-14">
        <div className="relative flex items-center gap-3">
          <div
            className="flex size-11 items-center justify-center rounded-lg border border-copper-400/40 bg-copper-500/15 text-copper-400"
            aria-hidden="true"
          >
            <HardHat size={23} strokeWidth={1.75} />
          </div>
          <div>
            <p className="font-display text-lg font-bold tracking-tight text-white">
              Legajo Digital Minero
            </p>
            <p className="text-xs text-stone-400">
              {esRrhh
                ? 'Operaciones San Juan — Consola de Recursos Humanos'
                : 'Operaciones San Juan — Portal de Trabajadores'}
            </p>
          </div>
        </div>

        <div className="relative my-auto max-w-md space-y-6 py-10">
          <div className="space-y-3 border-l-2 border-copper-400 pl-4">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-copper-400/30 bg-copper-500/15 px-2.5 py-1 text-xs font-semibold text-copper-400">
              <BadgeIcon size={13} strokeWidth={1.75} aria-hidden="true" />
              <span>
                {esRrhh ? 'Acceso Corporativo RRHH' : 'Billetera del Trabajador'}
              </span>
            </span>
            <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-white">
              {esRrhh
                ? 'Control centralizado de dotación y acreditación.'
                : 'Tu acreditación minera, siempre lista en el bolsillo.'}
            </h2>
            <p className="text-sm leading-relaxed text-stone-300">
              {esRrhh
                ? 'Auditá certificados, gestioná el estado laboral y mantené habilitada toda la operación desde un solo panel.'
                : 'Centralizá certificados obligatorios, recibí avisos antes del vencimiento y acreditá tu aptitud en garita en segundos.'}
            </p>
          </div>

          <ul className="space-y-3">
            {pilares.map(({ icon: Icono, titulo, detalle }) => (
              <li
                key={titulo}
                className="flex items-start gap-3 rounded-lg border border-white/10 bg-mining-900/80 p-3.5"
              >
                <div
                  className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border border-copper-400/25 bg-copper-500/10 text-copper-400"
                  aria-hidden="true"
                >
                  <Icono size={16} strokeWidth={1.75} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{titulo}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-stone-400">
                    {detalle}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative font-mono text-xs text-stone-500">
          Protección de datos personales — Ley 25.326
        </p>
      </aside>

      {/* Panel derecho de formulario + cabecera móvil */}
      <div className="flex min-h-screen flex-col">
        <header className="bg-console-grid flex items-center justify-between border-b border-white/10 bg-mining-950 px-4 py-3.5 text-white lg:hidden">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-8 items-center justify-center rounded-md border border-copper-400/40 bg-copper-500/15 text-copper-400"
              aria-hidden="true"
            >
              <HardHat size={17} strokeWidth={1.75} />
            </div>
            <span className="font-display text-base font-bold tracking-tight">
              {esRrhh ? 'Legajo Minero — RRHH' : 'Legajo Minero'}
            </span>
          </div>
          <span className="rounded-sm bg-copper-500/20 px-2 py-0.5 font-mono text-[11px] font-medium text-copper-400">
            San Juan
          </span>
        </header>

        <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 lg:px-10">
          <div
            className={cn(
              'w-full animate-fade-up',
              maxWidth === 'md' ? 'max-w-lg' : 'max-w-md'
            )}
          >
            <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
              <div className="h-1 w-full bg-copper-500" aria-hidden="true" />
              <div className="p-6 sm:p-8">
                <div className="mb-6 space-y-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold',
                      esRrhh
                        ? 'border-mining-800 bg-mining-950 text-copper-400'
                        : 'border-copper-400/35 bg-copper-50 text-copper-700'
                    )}
                  >
                    <BadgeIcon size={12} strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      {esRrhh ? 'Consola de RRHH' : 'Portal de Empleados'}
                    </span>
                  </span>
                  <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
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
            </div>

            {footer && <div className="mt-4">{footer}</div>}
          </div>
        </main>
      </div>
    </div>
  );
}
