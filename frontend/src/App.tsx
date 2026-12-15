import { Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui/toast';
import { AuthGuard } from './components/auth/AuthGuard';
import { AppLayout } from './components/layout/AppLayout';
import { AdminGuard } from './components/admin/AdminGuard';
import { AdminLayout } from './components/admin/AdminLayout';
import { RedireccionPorRol } from './components/admin/RedireccionPorRol';
import Login from './pages/Login';
import Registro from './pages/Registro';
import RecuperarContrasena from './pages/RecuperarContrasena';
import Dashboard from './pages/Dashboard';
import Documentos from './pages/Documentos';
import Alertas from './pages/Alertas';
import QR from './pages/QR';
import Perfil from './pages/Perfil';
import BusquedaDni from './pages/garita/BusquedaDni';
import Verificacion from './pages/garita/Verificacion';
import PanelRrhh from './pages/admin/PanelRrhh';
import LegajoDetalle from './pages/admin/LegajoDetalle';
import TiposDocumento from './pages/admin/TiposDocumento';
import Backups from './pages/admin/Backups';

function App() {
  return (
    <ToastProvider>
      <Routes>
      {/* Rutas públicas */}
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Registro />} />
      <Route path="/recuperar" element={<RecuperarContrasena />} />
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

      {/* Rutas protegidas del trabajador (con modo solo lectura offline).
          Un ADMINISTRADOR que entre acá es redirigido a /admin. */}
      <Route
        element={
          <AuthGuard>
            <RedireccionPorRol>
              <AppLayout />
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
    </ToastProvider>
  );
}

export default App;
