import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { apiFetch } from '@/lib/apiClient';
import { limpiarSnapshot } from '@/lib/offlineDb';
import type { AuthResponse, Usuario } from '@/types';

export interface DatosRegistro {
  nombreCompleto: string;
  dni: string;
  email: string;
  telefono: string;
  especialidad?: string;
  contrasena: string;
  aceptaConsentimientoDatos: boolean;
}

interface AuthContextValue {
  usuario: Usuario | null;
  isAuthenticated: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<boolean>;
  registrar: (datos: DatosRegistro) => Promise<boolean>;
  logout: () => Promise<void>;
  limpiarError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_KEY = 'accessToken';
const REFRESH_KEY = 'refreshToken';
const USUARIO_KEY = 'usuario';

function leerUsuarioGuardado(): Usuario | null {
  const raw = localStorage.getItem(USUARIO_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Usuario;
  } catch {
    return null;
  }
}

/** Lee el usuario persistido en localStorage (usado por useOfflineSync). */
export function obtenerUsuarioLocal(): Usuario | null {
  return leerUsuarioGuardado();
}

function guardarSesion(respuesta: AuthResponse): void {
  localStorage.setItem(TOKEN_KEY, respuesta.accessToken);
  localStorage.setItem(REFRESH_KEY, respuesta.refreshToken);
  localStorage.setItem(USUARIO_KEY, JSON.stringify(respuesta.usuario));
}

function limpiarSesion(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USUARIO_KEY);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(() =>
    localStorage.getItem(TOKEN_KEY) ? leerUsuarioGuardado() : null
  );
  const [autenticado, setAutenticado] = useState<boolean>(
    () => Boolean(localStorage.getItem(TOKEN_KEY))
  );
  const [error, setError] = useState<string | null>(null);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    try {
      const respuesta = await apiFetch<AuthResponse>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, contrasena: password }),
        },
        { reintentar401: false }
      );
      guardarSesion(respuesta);
      setUsuario(respuesta.usuario);
      setAutenticado(true);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al iniciar sesión');
      return false;
    }
  }, []);

  const registrar = useCallback(async (datos: DatosRegistro) => {
    setError(null);
    try {
      const respuesta = await apiFetch<AuthResponse>(
        '/api/auth/registrar',
        {
          method: 'POST',
          body: JSON.stringify(datos),
        },
        { reintentar401: false }
      );
      guardarSesion(respuesta);
      setUsuario(respuesta.usuario);
      setAutenticado(true);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al registrar');
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (refreshToken) {
      try {
        await apiFetch<void>(
          '/api/auth/logout',
          {
            method: 'POST',
            body: JSON.stringify({ refreshToken }),
          },
          { reintentar401: false }
        );
      } catch {
        // Best effort: el logout local procede aunque falle el servidor
      }
    }
    limpiarSesion();
    await limpiarSnapshot();
    setUsuario(null);
    setAutenticado(false);
  }, []);

  const limpiarError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      usuario,
      isAuthenticated: autenticado,
      error,
      login,
      registrar,
      logout,
      limpiarError,
    }),
    [usuario, autenticado, error, login, registrar, logout, limpiarError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
}
