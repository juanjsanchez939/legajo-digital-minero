import { describe, it, expect, vi, beforeEach } from 'vitest';
import { descargarBlob } from './descargas';

describe('descargarBlob', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:fake-url');
    URL.revokeObjectURL = vi.fn();
  });

  it('crea un object URL, dispara la descarga y lo revoca', () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const blob = new Blob(['contenido'], { type: 'text/csv' });

    descargarBlob(blob, 'nomina.csv');

    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledTimes(1);
    const anchor = click.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(anchor.download).toBe('nomina.csv');
    expect(anchor.href).toContain('blob:fake-url');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake-url');
  });
});
