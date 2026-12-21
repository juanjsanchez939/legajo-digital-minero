import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { createElement } from 'react';
import type { ReactNode } from 'react';
import { useDocumentos } from './useDocumentos';
import { OfflineProvider } from '@/contexts/OfflineContext';
import { guardarSnapshot, obtenerSnapshot, limpiarSnapshot } from '@/lib/offlineDb';
import type {
  DashboardResponse,
  Documento,
  OfflineSnapshot,
  TipoDocumento,
  Usuario,
} from '@/types';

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

const tipos: TipoDocumento[] = [
  { idTipoDocumento: 1, nombre: 'Libreta Sanitaria', obligatorio: true, diasAviso: 15 },
];

const documento: Documento = {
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

const documentoPorVencer: Documento = {
  ...documento,
  idDocumento: 11,
  fechaVencimiento: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10),
};

const dashboard: DashboardResponse = {
  semaforo: 'VERDE',
  vigentes: 1,
  proximos: 0,
  vencidos: 0,
  pendientes: 0,
  observados: 0,
  faltantes: 0,
  documentos: [documento],
  documentosFaltantes: [],
  fechaSincronizacionUtc: new Date().toISOString(),
};

type Ruta = { status?: number; data?: unknown };

function mockFetchRutas(rutas: Record<string, Ruta>) {
  globalThis.fetch = vi.fn().mockImplementation((url: string) => {
    const clave = Object.keys(rutas).find((k) => url.includes(k));
    const ruta = clave ? rutas[clave] : undefined;
    if (!ruta) {
      return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
    }
    const status = ruta.status ?? 200;
    return Promise.resolve({
      ok: status < 400,
      status,
      json: () => Promise.resolve(ruta.data),
    });
  });
}

function makeSnapshot(overrides: Partial<OfflineSnapshot> = {}): OfflineSnapshot {
  return {
    usuario,
    documentos: [],
    tiposDocumento: [],
    alertas: [],
    dashboard,
    ultimaSyncServidor: new Date(Date.now() - 60_000).toISOString(),
    ...overrides,
  };
}

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', {
    value: online,
    configurable: true,
    writable: true,
  });
}

function archivoPdf(nombre = 'doc.pdf'): File {
  return new File(['contenido-pdf'], nombre, { type: 'application/pdf' });
}

function wrapper({ children }: { children: ReactNode }) {
  return createElement(OfflineProvider, null, children);
}

describe('useDocumentos', () => {
  beforeEach(async () => {
    localStorage.clear();
    vi.restoreAllMocks();
    await limpiarSnapshot();
    setOnline(true);
  });

  it('online: carga documentos y tipos desde el servidor', async () => {
    mockFetchRutas({
      'mi-dashboard': { data: dashboard },
      'tipos-documento': { data: tipos },
    });

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.documentos).toHaveLength(1);
    expect(result.current.documentos[0]?.tipoNombre).toBe('Libreta Sanitaria');
    expect(result.current.tiposDocumento).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it('online: no escribe el snapshot (useOfflineSync es el único escritor)', async () => {
    await guardarSnapshot(
      makeSnapshot({ documentos: [], tiposDocumento: [] })
    );
    mockFetchRutas({
      'mi-dashboard': { data: dashboard },
      'tipos-documento': { data: tipos },
    });

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const snapshot = await obtenerSnapshot();
    expect(snapshot?.documentos).toHaveLength(0);
  });

  it('offline: usa el snapshot y recalcula el estado del documento', async () => {
    setOnline(false);
    await guardarSnapshot(
      makeSnapshot({
        documentos: [{ ...documentoPorVencer, estado: 'VIGENTE' }],
        tiposDocumento: tipos,
      })
    );

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.documentos[0]?.estado).toBe('PROXIMO');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('offline: bloquea si la fecha del dispositivo es anterior a la última sync', async () => {
    setOnline(false);
    await guardarSnapshot(
      makeSnapshot({
        documentos: [documento],
        tiposDocumento: tipos,
        ultimaSyncServidor: new Date(Date.now() + 86400_000).toISOString(),
      })
    );

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toContain('fecha');
    expect(result.current.documentos).toHaveLength(0);
  });

  it('cargarDocumento: envía FormData al endpoint y retorna true', async () => {
    mockFetchRutas({
      'documentos/cargar': { status: 201, data: documento },
      'mi-dashboard': { data: dashboard },
      'tipos-documento': { data: tipos },
    });

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let ok = false;
    await act(async () => {
      ok = await result.current.cargarDocumento({
        idTipoDocumento: 1,
        archivo: archivoPdf(),
        fechaVencimiento: '2030-01-01',
      });
    });

    expect(ok).toBe(true);
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const llamadaCarga = fetchMock.mock.calls.find(
      (c: unknown[]) => typeof c[0] === 'string' && c[0].includes('documentos/cargar')
    );
    expect(llamadaCarga).toBeDefined();
    const initCarga = llamadaCarga?.[1] as RequestInit | undefined;
    const body = initCarga?.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('idTipoDocumento')).toBe('1');
    expect(body.get('fechaVencimiento')).toBe('2030-01-01');
    expect((body.get('archivo') as File).name).toBe('doc.pdf');
  });

  it('cargarDocumento: rechaza formato inválido sin llamar a la API', async () => {
    mockFetchRutas({
      'mi-dashboard': { data: dashboard },
      'tipos-documento': { data: tipos },
    });

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const archivoExe = new File(['x'], 'virus.exe', { type: 'application/octet-stream' });
    let ok = true;
    await act(async () => {
      ok = await result.current.cargarDocumento({
        idTipoDocumento: 1,
        archivo: archivoExe,
      });
    });

    expect(ok).toBe(false);
    expect(result.current.error).toContain('Formato');
    const llamadas = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls;
    expect(
      llamadas.some(
        (c: unknown[]) => typeof c[0] === 'string' && c[0].includes('documentos/cargar')
      )
    ).toBe(false);
  });

  it('cargarDocumento: rechaza archivos de más de 5 MB', async () => {
    mockFetchRutas({
      'mi-dashboard': { data: dashboard },
      'tipos-documento': { data: tipos },
    });

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    const archivoGrande = archivoPdf('grande.pdf');
    Object.defineProperty(archivoGrande, 'size', { value: 6 * 1024 * 1024 });

    let ok = true;
    await act(async () => {
      ok = await result.current.cargarDocumento({
        idTipoDocumento: 1,
        archivo: archivoGrande,
      });
    });

    expect(ok).toBe(false);
    expect(result.current.error).toContain('5 MB');
  });

  it('cargarDocumento offline: retorna false con error y no llama a la API', async () => {
    setOnline(false);
    await guardarSnapshot(
      makeSnapshot({ documentos: [documento], tiposDocumento: tipos })
    );

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let ok = true;
    await act(async () => {
      ok = await result.current.cargarDocumento({
        idTipoDocumento: 1,
        archivo: archivoPdf(),
      });
    });

    expect(ok).toBe(false);
    expect(result.current.error).toContain('conexión');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('renovarDocumento: envía PUT multipart y retorna true', async () => {
    mockFetchRutas({
      'documentos/10': { data: documento },
      'mi-dashboard': { data: dashboard },
      'tipos-documento': { data: tipos },
    });

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    let ok = false;
    await act(async () => {
      ok = await result.current.renovarDocumento(10, {
        archivo: archivoPdf('nueva.pdf'),
        fechaVencimiento: '2031-01-01',
      });
    });

    expect(ok).toBe(true);
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const llamada = fetchMock.mock.calls.find(
      (c: unknown[]) =>
        typeof c[0] === 'string' &&
        c[0].includes('documentos/10') &&
        (c[1] as RequestInit | undefined)?.method === 'PUT'
    );
    expect(llamada).toBeDefined();
    const initRenovar = llamada?.[1] as RequestInit | undefined;
    expect(initRenovar?.body).toBeInstanceOf(FormData);
    const bodyRenovar = initRenovar?.body as FormData;
    expect(bodyRenovar.get('fechaVencimiento')).toBe('2031-01-01');
  });

  it('eliminarDocumento: envía DELETE y retorna true', async () => {
    let eliminado = false;
    globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes('documentos/10') && init?.method === 'DELETE') {
        eliminado = true;
        return Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve(undefined) });
      }
      if (url.includes('mi-dashboard')) {
        const data = eliminado ? { ...dashboard, documentos: [] } : dashboard;
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(data) });
      }
      if (url.includes('tipos-documento')) {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(tipos) });
      }
      return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
    });

    const { result } = renderHook(() => useDocumentos(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.documentos).toHaveLength(1);

    let ok = false;
    await act(async () => {
      ok = await result.current.eliminarDocumento(10);
    });

    expect(ok).toBe(true);
    await waitFor(() => expect(result.current.documentos).toHaveLength(0));
    expect(eliminado).toBe(true);
  });
});
