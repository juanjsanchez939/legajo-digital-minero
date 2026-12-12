import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from './Dashboard';
import { OfflineProvider } from '@/contexts/OfflineContext';
import type {
  DashboardResponse,
  Documento,
  TipoDocumento,
} from '@/types';

const tipos: TipoDocumento[] = [
  { idTipoDocumento: 1, nombre: 'Libreta Sanitaria', obligatorio: true, diasAviso: 15 },
  { idTipoDocumento: 2, nombre: 'Licencia de Conducir', obligatorio: true, diasAviso: 30 },
];

function documento(overrides: Partial<Documento> = {}): Documento {
  return {
    idDocumento: 1,
    idTipoDocumento: 1,
    tipoNombre: 'Libreta Sanitaria',
    obligatorio: true,
    tieneVencimiento: true,
    fechaVencimiento: '2030-01-01',
    estado: 'VIGENTE',
    estadoRevision: 'VALIDADO',
    nombreArchivo: 'a.pdf',
    fechaActualizacion: new Date().toISOString(),
    ...overrides,
  };
}

function makeDashboard(
  overrides: Partial<DashboardResponse> = {}
): DashboardResponse {
  return {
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
    ...overrides,
  };
}

function mockRutas(dashboard: DashboardResponse, tiposRespuesta: TipoDocumento[] = tipos) {
  globalThis.fetch = vi.fn().mockImplementation((url: string) => {
    if (url.includes('mi-dashboard')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(dashboard),
      });
    }
    if (url.includes('tipos-documento')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(tiposRespuesta),
      });
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
  });
}

function renderDashboard() {
  return render(
    <MemoryRouter>
      <OfflineProvider>
        <Dashboard />
      </OfflineProvider>
    </MemoryRouter>
  );
}

function fechaEnDias(dias: number): string {
  return new Date(Date.now() + dias * 86400_000).toISOString().slice(0, 10);
}

describe('Dashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      configurable: true,
      writable: true,
    });
  });

  it('semáforo verde: muestra APTO — VIGENTE', async () => {
    mockRutas(makeDashboard({ semaforo: 'VERDE', vigentes: 2 }));
    renderDashboard();

    expect(await screen.findByText('APTO — VIGENTE')).toBeDefined();
  });

  it('semáforo rojo: muestra NO APTO y el motivo', async () => {
    mockRutas(
      makeDashboard({
        semaforo: 'ROJO',
        motivo: 'HAY DOCUMENTOS VENCIDOS U OBSERVADOS',
        vencidos: 1,
      })
    );
    renderDashboard();

    expect(await screen.findByText(/NO APTO/)).toBeDefined();
    expect(
      await screen.findByText('HAY DOCUMENTOS VENCIDOS U OBSERVADOS')
    ).toBeDefined();
  });

  it('contadores rápidos: vigentes, próximos y vencidos', async () => {
    mockRutas(
      makeDashboard({ vigentes: 3, proximos: 2, pendientes: 1, vencidos: 1, faltantes: 1 })
    );
    renderDashboard();

    await waitFor(() =>
      expect(screen.getByTestId('contador-vigentes').textContent).toContain('3')
    );
    expect(screen.getByTestId('contador-proximos').textContent).toContain('3'); // 2 próximos + 1 pendiente
    expect(screen.getByTestId('contador-vencidos').textContent).toContain('2'); // 1 vencido + 1 faltante
  });

  it('lista próximos a vencer: máximo 5, ordenados por fecha más cercana', async () => {
    const documentosProximos = Array.from({ length: 7 }, (_, i) =>
      documento({
        idDocumento: i + 1,
        tipoNombre: `Doc ${i + 1}`,
        estado: 'PROXIMO',
        fechaVencimiento: fechaEnDias(i + 1),
      })
    ).reverse(); // desordenados: Doc 7 primero

    mockRutas(
      makeDashboard({
        semaforo: 'AMARILLO',
        proximos: 7,
        documentos: documentosProximos,
      })
    );
    renderDashboard();

    const items = await screen.findAllByTestId('item-proximo');
    expect(items).toHaveLength(5);
    expect(items[0]?.textContent).toContain('Doc 1');
  });

  it('lista crítica: muestra vencidos y faltantes en rojo', async () => {
    mockRutas(
      makeDashboard({
        semaforo: 'ROJO',
        vencidos: 1,
        faltantes: 1,
        documentos: [
          documento({
            idDocumento: 5,
            tipoNombre: 'Licencia de Conducir',
            idTipoDocumento: 2,
            estado: 'VENCIDO',
            fechaVencimiento: fechaEnDias(-10),
          }),
        ],
        documentosFaltantes: [tipos[0]!],
      })
    );
    renderDashboard();

    await waitFor(() =>
      expect(screen.getByTestId('lista-vencidos')).toBeDefined()
    );
    const lista = screen.getByTestId('lista-vencidos');
    expect(lista.textContent).toContain('Licencia de Conducir');
    expect(lista.textContent).toContain('FALTANTE');
    expect(lista.textContent).toContain('Libreta Sanitaria');
  });

  it('muestra la última sincronización y el botón de cargar documento', async () => {
    mockRutas(makeDashboard({ vigentes: 1 }));
    renderDashboard();

    expect(await screen.findByText(/última sincronización/i)).toBeDefined();
    expect(
      screen.getByRole('link', { name: /cargar nuevo documento/i })
    ).toBeDefined();
  });

  it('resumen documental: tipo sin documento obligatorio muestra Faltante', async () => {
    mockRutas(
      makeDashboard({
        documentos: [documento()], // solo Libreta cargada
        documentosFaltantes: [tipos[1]!],
      })
    );
    renderDashboard();

    expect(await screen.findByTestId('resumen-documental')).toBeDefined();
    const resumen = screen.getByTestId('resumen-documental');
    expect(resumen.textContent).toContain('Libreta Sanitaria');
    expect(resumen.textContent).toContain('Licencia de Conducir');
    expect(resumen.textContent).toContain('Faltante');
    expect(resumen.textContent).toContain('Vigente');
  });
});
