import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiFetch, OfflineError } from './apiClient';

describe('apiFetch', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('debe agregar Authorization header si hay token', async () => {
    localStorage.setItem('accessToken', 'test-token');
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ data: 'test' }),
    });
    globalThis.fetch = mockFetch;

    await apiFetch('/api/test');

    expect(mockFetch).toHaveBeenCalledWith(
      '/api/test',
      expect.objectContaining({
        headers: expect.any(Headers),
      })
    );
    const headers = mockFetch.mock.calls[0][1].headers;
    expect(headers.get('Authorization')).toBe('Bearer test-token');
  });

  it('debe lanzar OfflineError si fetch falla por red', async () => {
    const mockFetch = vi.fn().mockRejectedValue(new TypeError('fetch failed'));
    globalThis.fetch = mockFetch;

    await expect(apiFetch('/api/test')).rejects.toThrow(OfflineError);
  });

  it('debe lanzar Error si la respuesta no es ok', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ message: 'Bad Request' }),
    });
    globalThis.fetch = mockFetch;

    await expect(apiFetch('/api/test')).rejects.toThrow('Bad Request');
  });

  it('debe retornar undefined si la respuesta es 204 sin cuerpo', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')),
    });
    globalThis.fetch = mockFetch;

    const resultado = await apiFetch('/api/auth/logout', { method: 'POST' });
    expect(resultado).toBeUndefined();
  });

  it('no debe forzar Content-Type JSON si el body es FormData', async () => {
    const form = new FormData();
    form.append('idTipoDocumento', '1');
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: () => Promise.resolve({}),
    });
    globalThis.fetch = mockFetch;

    await apiFetch('/api/documentos/cargar', { method: 'POST', body: form });

    const headers = mockFetch.mock.calls[0][1].headers as Headers;
    expect(headers.has('Content-Type')).toBe(false);
  });

  it('no debe reintentar refresh en 401 si reintentar401 es false', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: () => Promise.resolve({ message: 'Correo o contraseña incorrectos.' }),
    });
    globalThis.fetch = mockFetch;

    await expect(
      apiFetch('/api/auth/login', { method: 'POST' }, { reintentar401: false })
    ).rejects.toThrow('Correo o contraseña incorrectos.');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});
