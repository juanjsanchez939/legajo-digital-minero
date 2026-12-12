import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { VisorArchivo } from './VisorArchivo';
import type { Documento } from '@/types';

const documentoPdf: Documento = {
  idDocumento: 10,
  idTipoDocumento: 1,
  tipoNombre: 'Libreta Sanitaria',
  obligatorio: true,
  tieneVencimiento: true,
  fechaVencimiento: '2030-01-01',
  estado: 'VIGENTE',
  estadoRevision: 'VALIDADO',
  nombreArchivo: 'libreta.pdf',
  fechaActualizacion: new Date().toISOString(),
};

const documentoImagen: Documento = {
  ...documentoPdf,
  idDocumento: 11,
  nombreArchivo: 'foto.jpg',
};

function mockFetchBlob(ok = true) {
  const blob = new Blob(['contenido'], {
    type: ok ? 'application/pdf' : 'application/json',
  });
  globalThis.fetch = vi.fn().mockResolvedValue(
    ok
      ? { ok: true, status: 200, blob: () => Promise.resolve(blob) }
      : {
          ok: false,
          status: 404,
          json: () => Promise.resolve({ title: 'Not found', status: 404 }),
          blob: () => Promise.resolve(blob),
        }
  );
}

describe('VisorArchivo', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:fake-url');
    URL.revokeObjectURL = vi.fn();
  });

  it('descarga el PDF con Authorization y lo muestra en el visor', async () => {
    localStorage.setItem('accessToken', 'token-123');
    mockFetchBlob(true);

    render(<VisorArchivo documento={documentoPdf} onCerrar={vi.fn()} />);

    const iframe = (await screen.findByTitle('libreta.pdf')) as HTMLIFrameElement;
    await waitFor(() => expect(iframe.src).toContain('blob:fake-url'));

    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/documentos/10/archivo');
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer token-123');
  });

  it('muestra una imagen con <img> cuando el archivo es jpg', async () => {
    mockFetchBlob(true);

    render(<VisorArchivo documento={documentoImagen} onCerrar={vi.fn()} />);

    const imagen = (await screen.findByAltText('foto.jpg')) as HTMLImageElement;
    await waitFor(() => expect(imagen.src).toContain('blob:fake-url'));
  });

  it('muestra error si la descarga falla', async () => {
    mockFetchBlob(false);

    render(<VisorArchivo documento={documentoPdf} onCerrar={vi.fn()} />);

    expect(await screen.findByRole('alert')).toBeDefined();
    expect(screen.getByRole('alert').textContent).toContain('No se pudo abrir');
  });
});
