import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from './AuthContext';
import { guardarSnapshot, obtenerSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type { AuthResponse, OfflineSnapshot, Usuario } from '@/types';

const usuario: Usuario = {
  idUsuario: 1,
  nombreCompleto: 'Juan Perez',
  dni: '30123456',
  email: 'juan@test.com',
  telefono: '2641234567',
  rol: 'TRABAJADOR',
  qrToken: 'qr-abc',
  activo: true,
  recibirAlertasEmail: true,
};

const authResponse: AuthResponse = {
  accessToken: 'token-123',
  refreshToken: 'refresh-123',
  expiraEnUtc: new Date(Date.now() + 3600_000).toISOString(),
  usuario,
};

const snapshot: OfflineSnapshot = {
  usuario,
  documentos: [],
  tiposDocumento: [],
  alertas: [],
  dashboard: {
    semaforo: 'VERDE',
    vigentes: 0,
    proximos: 0,
    vencidos: 0,
    pendientes: 0,
    observados: 0,
    faltantes: 0,
    documentos: [],
    documentosFaltantes: [],
    fechaSincronizacionUtc: new Date().toISOString(),
  },
  ultimaSyncServidor: new Date().toISOString(),
};

function mockFetchRespuesta(data: unknown, ok = true, status = 200) {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok,
    status,
    json: () => Promise.resolve(data),
  });
}

function wrapper({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}

describe('AuthContext', () => {
  beforeEach(async () => {
    localStorage.clear();
    vi.restoreAllMocks();
    await limpiarSnapshot();
  });

  it('estado inicial: no autenticado y sin usuario', () => {
    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.usuario).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('login exitoso guarda tokens, usuario y autentica', async () => {
    mockFetchRespuesta(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });

    let ok = false;
    await act(async () => {
      ok = await result.current.login('juan@test.com', 'password1');
    });

    expect(ok).toBe(true);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.usuario?.email).toBe('juan@test.com');
    expect(localStorage.getItem('accessToken')).toBe('token-123');
    expect(localStorage.getItem('refreshToken')).toBe('refresh-123');
    expect(localStorage.getItem('usuario')).not.toBeNull();

    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/login');
    expect(JSON.parse(init.body)).toEqual({
      email: 'juan@test.com',
      contrasena: 'password1',
    });
  });

  it('login fallido expone el mensaje del servidor y no autentica', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: () =>
        Promise.resolve({
          type: 'about:blank',
          title: 'No autorizado',
          status: 401,
          detail: 'Correo o contraseña incorrectos.',
        }),
    });
    const { result } = renderHook(() => useAuth(), { wrapper });

    let ok = true;
    await act(async () => {
      ok = await result.current.login('juan@test.com', 'mala12345');
    });

    expect(ok).toBe(false);
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.error).toBe('Correo o contraseña incorrectos.');
    expect(localStorage.getItem('accessToken')).toBeNull();
  });

  it('registrar exitoso autentica igual que login', async () => {
    mockFetchRespuesta(authResponse, true, 201);
    const { result } = renderHook(() => useAuth(), { wrapper });

    let ok = false;
    await act(async () => {
      ok = await result.current.registrar({
        nombreCompleto: 'Juan Perez',
        dni: '30123456',
        email: 'juan@test.com',
        telefono: '2641234567',
        contrasena: 'password1',
        aceptaConsentimientoDatos: true,
      });
    });

    expect(ok).toBe(true);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.usuario?.nombreCompleto).toBe('Juan Perez');
  });

  it('logout borra la sesión y limpia el snapshot offline', async () => {
    mockFetchRespuesta(authResponse);
    const { result } = renderHook(() => useAuth(), { wrapper });
    await act(async () => {
      await result.current.login('juan@test.com', 'password1');
    });
    await guardarSnapshot(snapshot);
    expect(await obtenerSnapshot()).not.toBeNull();

    mockFetchRespuesta(undefined, true, 204);
    await act(async () => {
      await result.current.logout();
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.usuario).toBeNull();
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('usuario')).toBeNull();
    expect(await obtenerSnapshot()).toBeNull();
  });

  it('restaura la sesión al montar si hay token y usuario guardados', () => {
    localStorage.setItem('accessToken', 'token-123');
    localStorage.setItem('refreshToken', 'refresh-123');
    localStorage.setItem('usuario', JSON.stringify(usuario));

    const { result } = renderHook(() => useAuth(), { wrapper });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.usuario?.nombreCompleto).toBe('Juan Perez');
  });
});
