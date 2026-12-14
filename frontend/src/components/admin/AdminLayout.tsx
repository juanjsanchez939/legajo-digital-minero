import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';

function claseNav({ isActive }: { isActive: boolean }): string {
  return `rounded-md px-3 py-1.5 text-sm font-medium ${
    isActive ? 'bg-white/20 text-white' : 'text-blue-100 hover:bg-white/10'
  }`;
}

export function AdminLayout() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();

  async function cerrarSesion() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-[#0f2e5a] px-4 py-3 text-white shadow-md print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <p className="text-lg font-bold leading-tight">
              Legajo Minero — Panel RRHH
            </p>
            {usuario && (
              <p className="text-xs text-blue-200">{usuario.nombreCompleto}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void cerrarSesion()}
            className="rounded-md border border-white/40 px-3 py-1.5 text-xs font-medium hover:bg-white/10"
          >
            Cerrar sesión
          </button>
        </div>
        <nav className="mx-auto mt-3 flex max-w-6xl gap-1 overflow-x-auto">
          <NavLink to="/admin" end className={claseNav}>
            Padrón
          </NavLink>
          <NavLink to="/admin/tipos" className={claseNav}>
            Tipos de documento
          </NavLink>
          <NavLink to="/admin/backups" className={claseNav}>
            Backups
          </NavLink>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-5">
        <Outlet />
      </main>
    </div>
  );
}
