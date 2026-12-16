import { describe, it, expect } from 'vitest';
import { extraerQrToken } from './qrToken';

describe('extraerQrToken', () => {
  it('extrae el token de una URL completa de verificación', () => {
    expect(
      extraerQrToken(
        'https://legajominero.com.ar/verificacion/3f2b8c1e-9d4a-4e6f-8a2b-1c2d3e4f5a6b'
      )
    ).toBe('3f2b8c1e-9d4a-4e6f-8a2b-1c2d3e4f5a6b');
  });

  it('extrae el token con barra final o query string', () => {
    expect(
      extraerQrToken('http://localhost/verificacion/3f2b8c1e-9d4a-4e6f/?src=qr')
    ).toBe('3f2b8c1e-9d4a-4e6f');
  });

  it('acepta un UUID o token directo', () => {
    expect(extraerQrToken('3f2b8c1e-9d4a-4e6f-8a2b-1c2d3e4f5a6b')).toBe(
      '3f2b8c1e-9d4a-4e6f-8a2b-1c2d3e4f5a6b'
    );
  });

  it('rechaza textos vacíos o URLs ajenas', () => {
    expect(extraerQrToken('')).toBeNull();
    expect(extraerQrToken('https://google.com/otra-cosa')).toBeNull();
    expect(extraerQrToken('corto')).toBeNull();
  });
});
