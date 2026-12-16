import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  ScanLine,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { AuthShell } from '@/components/auth/AuthShell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { Usuario } from '@/types';

function leerRolGuardado(): Usuario['rol'] | null {
  try {
    const raw = localStorage.getItem('usuario');
    if (!raw) return null;
    return (JSON.parse(raw) as Usuario).rol ?? null;
  } catch {
    return null;
  }
}

export default function Login() {
  const { login, logout, error } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [esCuentaRrhh, setEsCuentaRrhh] = useState(false);
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorLocal(null);
    setEsCuentaRrhh(false);

    if (!email.trim()) {
      setErrorLocal('Ingresá tu correo electrónico.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorLocal('El correo electrónico no tiene un formato válido.');
      return;
    }
    if (contrasena.length < 8) {
      setErrorLocal('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setEnviando(true);
    const ok = await login(email.trim(), contrasena);
    if (ok) {
      const rol = leerRolGuardado();
      if (rol === 'ADMINISTRADOR') {
        await logout();
        setEnviando(false);
        setEsCuentaRrhh(true);
        setErrorLocal(
          'Esta cuenta pertenece a RRHH. Ingresá desde el acceso de Recursos Humanos.'
        );
        return;
      }
      setEnviando(false);
      navigate('/', { replace: true });
      return;
    }
    setEnviando(false);
  }

  const mensajeError = errorLocal ?? error;
  const esBloqueo = Boolean(mensajeError?.toLowerCase().includes('bloqueada'));

  return (
    <AuthShell
      variant="trabajador"
      title="Iniciar sesión"
      subtitle="Ingresá a tu legajo digital con tu correo y contraseña."
      footer={
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card/80 px-4 py-3 text-center text-sm sm:flex-row sm:items-center sm:justify-between">
          <Link
            to="/admin/login"
            className="inline-flex items-center justify-center gap-1.5 font-medium text-mining-800 transition-colors hover:text-mining-950 hover:underline"
          >
            <Building2 size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Acceso RRHH</span>
          </Link>
          <span className="hidden text-border sm:inline" aria-hidden="true">
            |
          </span>
          <Link
            to="/garita"
            className="inline-flex items-center justify-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
          >
            <ScanLine size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Control de garita</span>
          </Link>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {mensajeError && (
          <AlertBanner variant={esBloqueo || esCuentaRrhh ? 'warning' : 'error'}>
            <p>{mensajeError}</p>
            {esCuentaRrhh && (
              <Link
                to="/admin/login"
                className="mt-1.5 inline-block font-semibold text-mining-900 underline"
              >
                Ir al acceso de RRHH
              </Link>
            )}
          </AlertBanner>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium text-foreground">
            Correo electrónico
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="usuario@minera.com"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="contrasena"
              className="text-sm font-medium text-foreground"
            >
              Contraseña
            </label>
            <Link
              to="/recuperar"
              className="text-xs font-medium text-mining-700 hover:text-mining-900 hover:underline"
            >
              Olvidé mi contraseña
            </Link>
          </div>
          <div className="relative">
            <Input
              id="contrasena"
              type={mostrarContrasena ? 'text' : 'password'}
              autoComplete="current-password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              placeholder="••••••••"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setMostrarContrasena((prev) => !prev)}
              aria-label={
                mostrarContrasena
                  ? 'Ocultar contraseña'
                  : 'Mostrar contraseña'
              }
              className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {mostrarContrasena ? (
                <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <Button type="submit" size="lg" disabled={enviando} className="mt-1 w-full">
          {enviando ? (
            <>
              <Loader2
                size={16}
                strokeWidth={1.75}
                className="animate-spin"
                aria-hidden="true"
              />
              Ingresando…
            </>
          ) : (
            <>
              <LogIn size={16} strokeWidth={1.75} aria-hidden="true" />
              Iniciar sesión
            </>
          )}
        </Button>

        <p className="pt-1 text-center text-sm text-muted-foreground">
          ¿Todavía no tenés cuenta?{' '}
          <Link
            to="/registro"
            className="font-semibold text-mining-800 hover:text-mining-950 hover:underline"
          >
            Crear cuenta
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
