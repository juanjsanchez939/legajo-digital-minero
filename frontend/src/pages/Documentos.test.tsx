import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Documentos from './Documentos';
import { OfflineProvider } from '@/contexts/OfflineContext';
import type {
  DashboardResponse,
  Documento,
  TipoDocumento,
} from '@/types';

const tipos: TipoDocumento[] = [
  { idTipoDocumento: 1, nombre: 'Libreta Sanitaria', obligatorio: true, diasAviso: 15 },
  { idTipoDocumento: 2, nombre: 'Curso SIPAT', obligatorio: false, diasAviso: 15 },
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
    nombreArchivo: 'libreta.pdf',
    fechaActualizacion: new Date().toISOString(),
    ...overrides,
  };
}

function makeDashboard(documentos: Documento[]): DashboardResponse {
  return {
    semaforo: 'VERDE',
    vigentes: documentos.length,
    proximos: 0,
    vencidos: 0,
    pendientes: 0,
    observados: 0,
    faltantes: 0,
    documentos,
    documentosFaltantes: [],
    fechaSincronizacionUtc: new Date().toISOString(),
  };
}

function fechaEnDias(dias: number): string {
  return new Date(Date.now() + dias * 86400_000).toISOString().slice(0, 10);
}

let llamadasCarga: number;

function mockRutas(documentos: Documento[]) {
  llamadasCarga = 0;
  globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    if (url.includes('documentos/cargar')) {
      llamadasCarga += 1;
      return Promise.resolve({
        ok: true,
        status: 201,
        json: () => Promise.resolve(documento({ idDocumento: 99 })),
      });
    }
    if (url.includes('mi-dashboard')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(makeDashboard(documentos)),
      });
    }
    if (url.includes('tipos-documento')) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(tipos),
      });
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url} ${init?.method ?? ''}`));
  });
}

function renderDocumentos() {
  return render(
    <MemoryRouter>
      <OfflineProvider>
        <Documentos />
      </OfflineProvider>
    </MemoryRouter>
  );
}

async function abrirModalCarga(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /cargar \/ renovar/i }));
  expect(await screen.findByRole('heading', { name: /cargar documento/i })).toBeDefined();
}

describe('Documentos', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      configurable: true,
      writable: true,
    });
  });

  it('lista los documentos con su estado', async () => {
    mockRutas([
      documento(),
      documento({
        idDocumento: 2,
        idTipoDocumento: 2,
        tipoNombre: 'Curso SIPAT',
        obligatorio: false,
        estado: 'PROXIMO',
        fechaVencimiento: fechaEnDias(5),
      }),
    ]);
    renderDocumentos();

    expect(await screen.findByText('Libreta Sanitaria')).toBeDefined();
    expect(screen.getByText('Curso SIPAT')).toBeDefined();
    expect(screen.getByText('Vigente')).toBeDefined();
    expect(screen.getByText('Próximo')).toBeDefined();
  });

  it('botón eliminar solo visible en documentos no obligatorios', async () => {
    mockRutas([
      documento(), // obligatorio
      documento({
        idDocumento: 2,
        idTipoDocumento: 2,
        tipoNombre: 'Curso SIPAT',
        obligatorio: false,
      }),
    ]);
    renderDocumentos();

    await screen.findByText('Libreta Sanitaria');
    expect(screen.getAllByRole('button', { name: /eliminar/i })).toHaveLength(1);
  });

  it('abre el modal de carga con el selector de tipo', async () => {
    mockRutas([]);
    const user = userEvent.setup();
    renderDocumentos();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /cargar \/ renovar/i })).toBeDefined()
    );

    await abrirModalCarga(user);

    const selector = screen.getByLabelText(/tipo de documento/i) as HTMLSelectElement;
    expect(selector.options).toHaveLength(2);
    expect(screen.getByLabelText(/sin fecha de vencimiento/i)).toBeDefined();
    expect(screen.getByLabelText(/^archivo$/i)).toBeDefined();
  });

  it('modal: archivo inválido muestra error y no llama a la API', async () => {
    mockRutas([]);
    // applyAccept:false simula un archivo adjuntado por arrastre (bypass del accept del input)
    const user = userEvent.setup({ applyAccept: false });
    renderDocumentos();
    await abrirModalCarga(user);

    const archivoExe = new File(['x'], 'virus.exe', { type: 'application/octet-stream' });
    await user.upload(screen.getByLabelText(/^archivo$/i), archivoExe);
    await user.click(screen.getByRole('button', { name: /confirmar/i }));

    expect(await screen.findByText(/formato no permitido/i)).toBeDefined();
    expect(llamadasCarga).toBe(0);
  });

  it('modal: fecha de vencimiento anterior a hoy muestra error', async () => {
    mockRutas([]);
    const user = userEvent.setup();
    renderDocumentos();
    await abrirModalCarga(user);

    await user.type(screen.getByLabelText(/^fecha de vencimiento$/i), '2020-01-01');
    await user.upload(
      screen.getByLabelText(/^archivo$/i),
      new File(['pdf'], 'doc.pdf', { type: 'application/pdf' })
    );
    await user.click(screen.getByRole('button', { name: /confirmar/i }));

    expect(
      await screen.findByText(/no puede ser anterior a hoy/i)
    ).toBeDefined();
    expect(llamadasCarga).toBe(0);
  });

  it('modal: envío válido muestra resumen de confirmación y luego sube el documento', async () => {
    mockRutas([]);
    const user = userEvent.setup();
    renderDocumentos();
    await abrirModalCarga(user);

    await user.selectOptions(screen.getByLabelText(/tipo de documento/i), '1');
    const fecha = fechaEnDias(30);
    await user.type(screen.getByLabelText(/^fecha de vencimiento$/i), fecha);
    await user.upload(
      screen.getByLabelText(/^archivo$/i),
      new File(['pdf'], 'doc.pdf', { type: 'application/pdf' })
    );
    await user.click(screen.getByRole('button', { name: /revisar/i }));

    // Paso de confirmación previa: resumen sin haber llamado a la API todavía
    expect(await screen.findByText(/confirmar carga/i)).toBeDefined();
    expect(screen.getByText('Libreta Sanitaria')).toBeDefined();
    expect(screen.getByText(/doc\.pdf/)).toBeDefined();
    const [anio, mes, dia] = fecha.split('-');
    expect(screen.getByText(`${dia}/${mes}/${anio}`)).toBeDefined();
    expect(llamadasCarga).toBe(0);

    await user.click(screen.getByRole('button', { name: /confirmar carga/i }));

    await waitFor(() => expect(llamadasCarga).toBe(1));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: /cargar documento/i })).toBeNull()
    );
  });

  it('renovar: abre el modal en modo renovación', async () => {
    mockRutas([documento()]);
    const user = userEvent.setup();
    renderDocumentos();

    await user.click(await screen.findByRole('button', { name: /^renovar$/i }));
    expect(
      await screen.findByRole('heading', { name: /renovar documento/i })
    ).toBeDefined();
  });
});
