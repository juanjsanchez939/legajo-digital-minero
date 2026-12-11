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
});
