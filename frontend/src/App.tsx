import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthGuard } from './components/auth/AuthGuard';
import { AppLayout } from './components/layout/AppLayout';
import Login from './pages/Login';
import Registro from './pages/Registro';
import RecuperarContrasena from './pages/RecuperarContrasena';
import Dashboard from './pages/Dashboard';
import Documentos from './pages/Documentos';
import Alertas from './pages/Alertas';
import QR from './pages/QR';
import Perfil from './pages/Perfil';
import BusquedaDni from './pages/garita/BusquedaDni';
import VerificacionPlaceholder from './pages/VerificacionPlaceholder';

function App() {
  return (
    <Routes>
      {/* Rutas públicas */}
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<Registro />} />
      <Route path="/recuperar" element={<RecuperarContrasena />} />
      <Route path="/verificacion/:qrToken" element={<VerificacionPlaceholder />} />

      {/* Rutas protegidas del trabajador (con modo solo lectura offline) */}
      <Route
        element={
          <AuthGuard>
            <AppLayout />
          </AuthGuard>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/documentos" element={<Documentos />} />
        <Route path="/alertas" element={<Alertas />} />
        <Route path="/qr" element={<QR />} />
        <Route path="/perfil" element={<Perfil />} />
        <Route path="/garita" element={<BusquedaDni />} />
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
