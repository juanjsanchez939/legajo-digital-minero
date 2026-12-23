import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui/toast';
import { Skeleton } from './components/ui/skeleton';
import { AuthGuard } from './components/auth/AuthGuard';
import { SoloMovilGuard } from './components/auth/SoloMovilGuard';
import { AppLayout } from './components/layout/AppLayout';
import { AdminGuard } from './components/admin/AdminGuard';
import { AdminLayout } from './components/admin/AdminLayout';
import { RedireccionPorRol } from './components/admin/RedireccionPorRol';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Documentos from './pages/Documentos';
import Alertas from './pages/Alertas';
import Perfil from './pages/Perfil';
import BusquedaDni from './pages/garita/BusquedaDni';
import Verificacion from './pages/garita/Verificacion';

const RecuperarContrasena = lazy(() => import('./pages/RecuperarContrasena'));
const RestablecerContrasena = lazy(
  () => import('./pages/RestablecerContrasena')
);
const QR = lazy(() => import('./pages/QR'));
const LoginRrhh = lazy(() => import('./pages/admin/LoginRrhh'));
const PanelRrhh = lazy(() => import('./pages/admin/PanelRrhh'));
const LegajoDetalle = lazy(() => import('./pages/admin/LegajoDetalle'));
const TiposDocumento = lazy(() => import('./pages/admin/TiposDocumento'));
const Backups = lazy(() => import('./pages/admin/Backups'));

function FallbackRuta() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
      <Skeleton className="h-10 w-56 rounded-xl" />
      <Skeleton className="h-44 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}

function App() {
  return (
    <ToastProvider>
      <Suspense fallback={<FallbackRuta />}>
        <Routes>
          {/* Rutas públicas */}
          <Route
            path="/login"
            element={
              <SoloMovilGuard>
                <Login />
              </SoloMovilGuard>
            }
          />
          <Route path="/admin/login" element={<LoginRrhh />} />
          <Route path="/registro" element={<Navigate to="/login" replace />} />
          <Route path="/recuperar" element={<RecuperarContrasena />} />
          <Route path="/restablecer" element={<RestablecerContrasena />} />
          <Route path="/verificacion/:qrToken" element={<Verificacion />} />
          <Route path="/garita" element={<BusquedaDni />} />

          {/* Panel de RRHH (solo ADMINISTRADOR) */}
          <Route
            element={
              <AdminGuard>
                <AdminLayout />
              </AdminGuard>
            }
          >
            <Route path="/admin" element={<PanelRrhh />} />
            <Route path="/admin/trabajadores/:id" element={<LegajoDetalle />} />
            <Route path="/admin/tipos" element={<TiposDocumento />} />
            <Route path="/admin/backups" element={<Backups />} />
          </Route>

          {/* Rutas protegidas del trabajador (exclusivas móviles, con modo solo lectura offline).
              Un ADMINISTRADOR que entre acá es redirigido a /admin antes del bloqueo móvil. */}
          <Route
            element={
              <AuthGuard>
                <RedireccionPorRol>
                  <SoloMovilGuard>
                    <AppLayout />
                  </SoloMovilGuard>
                </RedireccionPorRol>
              </AuthGuard>
            }
          >
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/documentos" element={<Documentos />} />
            <Route path="/alertas" element={<Alertas />} />
            <Route path="/qr" element={<QR />} />
            <Route path="/perfil" element={<Perfil />} />
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </ToastProvider>
  );
}

export default App;
