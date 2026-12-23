import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  DatabaseBackup,
  FileCog,
  HardHat,
  LogOut,
  Menu,
  ScanLine,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { RelojVivo } from '@/components/layout/RelojVivo';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/admin', label: 'Padrón', icon: Users, end: true },
  { to: '/admin/tipos', label: 'Tipos de documento', icon: FileCog, end: false },
  { to: '/admin/backups', label: 'Backups', icon: DatabaseBackup, end: false },
];

export function AdminLayout() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuAbierto, setMenuAbierto] = useState(false);
  useEscapeClose(() => setMenuAbierto(false), menuAbierto);

  async function cerrarSesion() {
    await logout();
    navigate('/admin/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-background lg:flex">
      {/* Overlay móvil cuando el drawer está abierto */}
      {menuAbierto && (
        <div
          aria-hidden="true"
          onClick={() => setMenuAbierto(false)}
          className="fixed inset-0 z-30 bg-mining-950/55 backdrop-blur-xs lg:hidden print:hidden"
        />
      )}

      {/* Sidebar único responsive (Basalto Cordillerano + Cobre) */}
      <aside
        id="admin-sidebar"
        aria-label="Navegación de RRHH"
        className={cn(
          'bg-console-grid fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-white/10 bg-mining-950 text-white transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 print:hidden',
          menuAbierto ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-copper-400/40 bg-copper-500/15 text-copper-400"
              aria-hidden="true"
            >
              <HardHat size={20} strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="font-display truncate text-sm font-bold leading-tight tracking-tight text-white">
                Legajo Minero
              </p>
              <p className="truncate text-[11px] font-medium text-stone-400">
                Panel RRHH — San Juan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMenuAbierto(false)}
            aria-label="Cerrar menú"
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-stone-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-copper-400 focus-visible:outline-none lg:hidden"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Reloj operativo en vivo (hora oficial San Juan) */}
        <div className="px-3 pt-3">
          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-mining-900/90 px-3 py-2">
            <RelojVivo
              conPulso
              className="font-mono text-xs font-medium text-stone-200"
            />
            <span className="font-mono text-[10px] font-semibold text-copper-400">
              UTC-3 SJ
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icono, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMenuAbierto(false)}
              className={({ isActive }) =>
                cn(
                  'group relative flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-copper-400',
                  isActive
                    ? 'border-copper-400/35 bg-copper-500/15 text-white'
                    : 'border-transparent text-stone-300 hover:bg-white/6 hover:text-white'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-sm bg-copper-400"
                    />
                  )}
                  <Icono
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className={cn(
                      'shrink-0',
                      isActive ? 'text-copper-400' : 'text-stone-400 group-hover:text-stone-200'
                    )}
                  />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}

          <div className="my-3 border-t border-white/10" />

          <Link
            to="/garita"
            onClick={() => setMenuAbierto(false)}
            className="group flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-3 py-2.5 text-sm font-medium text-stone-300 transition-colors duration-150 outline-none hover:bg-white/6 hover:text-white focus-visible:ring-2 focus-visible:ring-copper-400"
          >
            <ScanLine
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-stone-400 group-hover:text-copper-400"
            />
            <span>Verificador Garita</span>
          </Link>
        </nav>

        <div className="border-t border-white/10 p-3">
          {usuario && (
            <div className="mb-2.5 rounded-lg border border-white/10 bg-mining-900/90 px-3 py-2.5">
              <p className="truncate text-sm font-semibold text-white">
                {usuario.nombreCompleto}
              </p>
              <p className="truncate font-mono text-xs text-stone-400">
                {usuario.email}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void cerrarSesion()}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-stone-200 transition-colors duration-150 hover:border-copper-400/40 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-copper-400 focus-visible:outline-none active:scale-[0.98]"
          >
            <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Contenedor derecho: topbar móvil + contenido principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-card/95 px-4 py-3 backdrop-blur-md lg:hidden print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuAbierto((prev) => !prev)}
              aria-label="Abrir menú"
              aria-expanded={menuAbierto}
              aria-controls="admin-sidebar"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <span className="font-display text-sm font-bold text-foreground">
              Legajo Minero
            </span>
          </div>
          {usuario && (
            <span className="max-w-40 truncate font-mono text-xs text-muted-foreground">
              {usuario.email}
            </span>
          )}
        </header>

        <main className="flex-1">
          <div
            key={location.pathname}
            className="mx-auto w-full max-w-7xl px-4 py-6 animate-fade-up sm:px-6 lg:px-8"
          >
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
