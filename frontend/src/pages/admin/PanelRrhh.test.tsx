import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PanelRrhh from './PanelRrhh';
import type { PadronResponse, TrabajadorPadron } from '@/types';

function trabajador(
  i: number,
  overrides: Partial<TrabajadorPadron> = {}
): TrabajadorPadron {
  return {
    idUsuario: i,
    nombreCompleto: `Trabajador ${i}`,
    dni: `300000${String(i).padStart(2, '0')}`,
    especialidad: 'Operador',
    email: `w${i}@test.com`,
    telefono: '2641234567',
    activo: true,
    rol: 'TRABAJADOR',
    semaforo: 'VERDE',
    contadores: {
      vigentes: 2,
      proximos: 0,
      vencidos: 0,
      pendientes: 0,
      observados: 0,
      faltantes: 0,
    },
    ...overrides,
  };
}

function padronResponse(overrides: Partial<PadronResponse> = {}): PadronResponse {
  return {
    items: [],
    page: 1,
    pageSize: 25,
    totalItems: 0,
    metricas: { total: 0, totalVerde: 0, totalAmarillo: 0, totalRojo: 0, totalInactivos: 0 },
    ...overrides,
  };
}

let urls: string[];

function mockFetch(handler: (url: string) => unknown) {
  urls = [];
  globalThis.fetch = vi.fn().mockImplementation((url: string) => {
    urls.push(url);
    const body = handler(url);
    if (body === undefined) {
      return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve(body),
      blob: () => Promise.resolve(new Blob(['csv'], { type: 'text/csv' })),
    });
  });
}

function renderPanel() {
  return render(
    <MemoryRouter>
      <PanelRrhh />
    </MemoryRouter>
  );
}

describe('PanelRrhh (padrón)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    URL.createObjectURL = vi.fn(() => 'blob:fake-url');
    URL.revokeObjectURL = vi.fn();
    window.print = vi.fn();
  });

  it('muestra tarjetas y filas del padrón', async () => {
    mockFetch(() =>
      padronResponse({
        totalItems: 2,
        metricas: { total: 10, totalVerde: 6, totalAmarillo: 2, totalRojo: 2, totalInactivos: 1 },
        items: [
          trabajador(1, { nombreCompleto: 'Ana Uno', dni: '31111111' }),
          trabajador(2, {
            nombreCompleto: 'Beto Dos',
            dni: '32222222',
            semaforo: 'ROJO',
            activo: false,
          }),
        ],
      })
    );
    renderPanel();

    await screen.findByTestId('tarjeta-total');
    expect(screen.getByTestId('tarjeta-total').textContent).toContain('10');
    expect(screen.getByTestId('tarjeta-verde').textContent).toContain('6');
    expect(screen.getByTestId('tarjeta-amarillo').textContent).toContain('2');
    expect(screen.getByTestId('tarjeta-rojo').textContent).toContain('2');
    expect(screen.getByTestId('tarjeta-rojo').textContent).toContain('1 inactivos');

    const filas = screen.getAllByTestId('fila-padron');
    expect(filas).toHaveLength(2);
    expect(filas[0]?.textContent).toContain('Ana Uno');
    expect(filas[0]?.textContent).toContain('31111111');
    expect(filas[1]?.textContent).toContain('Baja');

    const links = screen.getAllByRole('link', { name: /ver legajo/i });
    expect(links).toHaveLength(2);
    expect(links[0]?.getAttribute('href')).toBe('/admin/trabajadores/1');
  });

  it('la búsqueda con debounce envía busqueda y vuelve a página 1', async () => {
    mockFetch(() => padronResponse({ totalItems: 1, items: [trabajador(1)] }));
    const user = userEvent.setup();
    renderPanel();
    await screen.findByTestId('fila-padron');

    await user.type(screen.getByLabelText(/buscar/i), 'Smith');

    await waitFor(
      () => expect(urls.some((u) => u.includes('busqueda=Smith'))).toBe(true),
      { timeout: 2000 }
    );
    const ultima = urls.filter((u) => u.includes('busqueda=Smith')).pop();
    expect(ultima).toContain('page=1');
  });

  it('filtros rápidos envían los parámetros correspondientes', async () => {
    mockFetch(() => padronResponse());
    const user = userEvent.setup();
    renderPanel();
    await screen.findByTestId('tarjeta-total');

    await user.click(screen.getByRole('button', { name: 'Verde' }));
    await waitFor(() =>
      expect(urls.some((u) => u.includes('estadoSemaforo=VERDE'))).toBe(true)
    );

    await user.click(screen.getByRole('button', { name: 'Pendientes de revisión' }));
    await waitFor(() =>
      expect(urls.some((u) => u.includes('pendientesRevision=true'))).toBe(true)
    );
    const conPendientes = urls.filter((u) => u.includes('pendientesRevision=true')).pop();
    expect(conPendientes).not.toContain('estadoSemaforo');

    await user.click(screen.getByRole('button', { name: 'Inactivos' }));
    await waitFor(() =>
      expect(urls.some((u) => u.includes('activo=false'))).toBe(true)
    );

    await user.click(screen.getByRole('button', { name: 'Todos' }));
    await waitFor(() => {
      const ultima = urls[urls.length - 1] ?? '';
      expect(ultima).not.toContain('estadoSemaforo');
      expect(ultima).not.toContain('pendientesRevision');
      expect(ultima).not.toContain('activo=');
    });
  });

  it('paginación: siguiente pide page=2 y muestra la página', async () => {
    mockFetch((url) => {
      const page = url.includes('page=2') ? 2 : 1;
      return padronResponse({
        page,
        totalItems: 60,
        items: [trabajador(page)],
      });
    });
    const user = userEvent.setup();
    renderPanel();

    expect(
      await screen.findByText('Página 1 de 3 (60 trabajadores)')
    ).toBeDefined();
    expect(screen.getByRole('button', { name: 'Anterior' })).toHaveProperty(
      'disabled',
      true
    );

    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    await waitFor(() =>
      expect(urls.some((u) => u.includes('page=2'))).toBe(true)
    );
    expect(
      await screen.findByText('Página 2 de 3 (60 trabajadores)')
    ).toBeDefined();
  });

  it('exportar CSV llama al endpoint con los filtros activos y descarga nomina.csv', async () => {
    mockFetch(() => padronResponse());
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    const user = userEvent.setup();
    renderPanel();
    await screen.findByTestId('tarjeta-total');

    await user.click(screen.getByRole('button', { name: 'Verde' }));
    await waitFor(() =>
      expect(urls.some((u) => u.includes('estadoSemaforo=VERDE'))).toBe(true)
    );

    await user.click(screen.getByRole('button', { name: /exportar nómina csv/i }));

    await waitFor(() =>
      expect(
        urls.some(
          (u) =>
            u.includes('/api/admin/trabajadores/exportar-csv') &&
            u.includes('estadoSemaforo=VERDE')
        )
      ).toBe(true)
    );
    const urlCsv = urls.find((u) => u.includes('exportar-csv')) ?? '';
    expect(urlCsv).not.toContain('page=');
    expect(click).toHaveBeenCalled();
    const anchor = click.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(anchor.download).toBe('nomina.csv');
  });

  it('imprimir PDF trae todas las páginas filtradas y llama a window.print', async () => {
    mockFetch((url) => {
      if (url.includes('pageSize=100')) {
        if (url.includes('page=1')) {
          return padronResponse({
            page: 1,
            pageSize: 100,
            totalItems: 120,
            items: Array.from({ length: 100 }, (_, i) => trabajador(i + 1)),
          });
        }
        return padronResponse({
          page: 2,
          pageSize: 100,
          totalItems: 120,
          items: Array.from({ length: 20 }, (_, i) => trabajador(i + 101)),
        });
      }
      return padronResponse({ totalItems: 120, items: [trabajador(1)] });
    });
    const user = userEvent.setup();
    renderPanel();
    await screen.findByTestId('fila-padron');

    await user.click(screen.getByRole('button', { name: /imprimir \/ exportar pdf/i }));

    await waitFor(() => expect(window.print).toHaveBeenCalled());
    const seccion = screen.getByTestId('nomina-impresion');
    expect(seccion.textContent).toContain('Nómina de trabajadores');
    expect(seccion.textContent).toContain('Trabajador 1');
    expect(seccion.textContent).toContain('Trabajador 120');
    expect(urls.filter((u) => u.includes('pageSize=100'))).toHaveLength(2);
  });

  it('alta de trabajador por RRHH envía POST /api/admin/trabajadores y muestra la clave inicial', async () => {
    const peticionesPost: Array<{ url: string; body: unknown }> = [];
    globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (init?.method === 'POST' && url.endsWith('/api/admin/trabajadores')) {
        const body = JSON.parse(init.body as string);
        peticionesPost.push({ url, body });
        return Promise.resolve({
          ok: true,
          status: 201,
          json: () =>
            Promise.resolve({
              idUsuario: 99,
              nombreCompleto: body.nombreCompleto,
              dni: body.dni,
              email: body.email,
              rol: 'TRABAJADOR',
              contrasenaInicial: 'TempMinera99!',
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve(padronResponse({ totalItems: 1, items: [trabajador(1)] })),
      });
    });

    const user = userEvent.setup();
    renderPanel();
    await screen.findByTestId('fila-padron');

    await user.click(screen.getByRole('button', { name: /nuevo trabajador/i }));
    const dialogo = await screen.findByRole('dialog', { name: /alta de trabajador/i });

    await user.type(dialogo.querySelector('#nuevo-trab-nombre')!, 'Pedro Gómez');
    await user.type(dialogo.querySelector('#nuevo-trab-dni')!, '34567890');
    await user.type(dialogo.querySelector('#nuevo-trab-telefono')!, '2645551122');
    await user.type(dialogo.querySelector('#nuevo-trab-email')!, 'pedro@minera.com');
    await user.click(screen.getByRole('button', { name: /crear trabajador/i }));

    await waitFor(() => expect(peticionesPost).toHaveLength(1));
    expect(peticionesPost[0]?.body).toMatchObject({
      nombreCompleto: 'Pedro Gómez',
      dni: '34567890',
      email: 'pedro@minera.com',
    });
    expect(await screen.findByText('TempMinera99!')).toBeDefined();
  });
});
