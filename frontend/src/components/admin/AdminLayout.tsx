import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  DatabaseBackup,
  FileCog,
  LogOut,
  Menu,
  ScanLine,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useEscapeClose } from '@/hooks/useEscapeClose';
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
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-background lg:flex">
      {/* Overlay móvil cuando el drawer está abierto */}
      {menuAbierto && (
        <div
          aria-hidden="true"
          onClick={() => setMenuAbierto(false)}
          className="fixed inset-0 z-30 bg-mining-950/40 backdrop-blur-xs lg:hidden print:hidden"
        />
      )}

      {/* Sidebar único responsive (drawer en < lg, fijo en lg+) */}
      <aside
        id="admin-sidebar"
        aria-label="Navegación de RRHH"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-white/10 bg-mining-950 text-white transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 print:hidden',
          menuAbierto ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-blue-100"
              aria-hidden="true"
            >
              <ShieldCheck size={19} strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight tracking-tight text-white">
                Legajo Minero
              </p>
              <p className="truncate text-xs text-blue-200/80">Panel RRHH</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMenuAbierto(false)}
            aria-label="Cerrar menú"
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-blue-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none lg:hidden"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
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
                  'group relative flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-white/60',
                  isActive
                    ? 'bg-white/15 text-white shadow-2xs'
                    : 'text-blue-100/80 hover:bg-white/8 hover:text-white'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-blue-300"
                    />
                  )}
                  <Icono
                    size={18}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className="shrink-0"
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
            className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-blue-100/80 transition-colors outline-none hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <ScanLine size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>Verificador Garita</span>
          </Link>
        </nav>

        <div className="border-t border-white/10 p-3">
          {usuario && (
            <div className="mb-2.5 rounded-lg bg-white/5 px-3 py-2">
              <p className="truncate text-sm font-medium text-white">
                {usuario.nombreCompleto}
              </p>
              <p className="truncate text-xs text-blue-200/75">
                {usuario.email}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => void cerrarSesion()}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none active:scale-[0.98]"
          >
            <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Contenedor derecho: topbar móvil + contenido principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-card px-4 py-3 shadow-2xs lg:hidden print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMenuAbierto((prev) => !prev)}
              aria-label="Abrir menú"
              aria-expanded={menuAbierto}
              aria-controls="admin-sidebar"
              className="inline-flex size-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Menu size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <span className="text-sm font-semibold text-foreground">
              Legajo Minero
            </span>
          </div>
          {usuario && (
            <span className="max-w-40 truncate text-xs text-muted-foreground">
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
