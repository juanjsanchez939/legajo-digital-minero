import { describe, it, expect } from 'vitest';
import { padronQueryString } from './adminQueries';

describe('padronQueryString', () => {
  it('construye query con page, pageSize, búsqueda codificada y filtros', () => {
    const qs = padronQueryString({
      page: 2,
      pageSize: 25,
      busqueda: 'Juan Pérez',
      estadoSemaforo: 'VERDE',
      activo: false,
      pendientesRevision: true,
    });

    expect(qs).toBe(
      'page=2&pageSize=25&busqueda=Juan+P%C3%A9rez&estadoSemaforo=VERDE&activo=false&pendientesRevision=true'
    );
  });

  it('omite undefined y búsqueda vacía', () => {
    expect(
      padronQueryString({
        page: 1,
        pageSize: 25,
        busqueda: '   ',
        estadoSemaforo: undefined,
      })
    ).toBe('page=1&pageSize=25');
  });

  it('sin parámetros devuelve string vacío', () => {
    expect(padronQueryString({})).toBe('');
  });
});
