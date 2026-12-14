import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import TiposDocumento from './TiposDocumento';
import type { TipoDocumentoAdmin } from '@/types';

function tipo(
  id: number,
  nombre: string,
  overrides: Partial<TipoDocumentoAdmin> = {}
): TipoDocumentoAdmin {
  return {
    idTipoDocumento: id,
    nombre,
    descripcion: undefined,
    obligatorio: true,
    diasAviso: 15,
    activo: true,
    ...overrides,
  };
}

interface Peticion {
  url: string;
  method: string;
  body?: unknown;
}

let tiposState: TipoDocumentoAdmin[];
let peticiones: Peticion[];

function json(data: unknown, status = 200) {
  // Clona como un fetch real: React hace bail-out si el estado es la misma referencia
  const copia = data === undefined ? undefined : JSON.parse(JSON.stringify(data));
  return Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(copia),
  });
}

function mockApi(initial: TipoDocumentoAdmin[]) {
  tiposState = initial.map((t) => ({ ...t }));
  peticiones = [];

  globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    peticiones.push({ url, method, body });

    if (url.endsWith('/api/admin/tipos-documento') && method === 'GET') {
      return json(tiposState);
    }
    if (url.endsWith('/api/admin/tipos-documento') && method === 'POST') {
      const nuevo: TipoDocumentoAdmin = { idTipoDocumento: 99, activo: true, ...body };
      tiposState.push(nuevo);
      return json(nuevo, 201);
    }
    if (url.includes('/activo') && method === 'PATCH') {
      const id = Number(url.split('/').slice(-2)[0]);
      const idx = tiposState.findIndex((t) => t.idTipoDocumento === id);
      tiposState[idx] = { ...tiposState[idx], activo: body.activo };
      return json(undefined, 204);
    }
    if (url.includes('/api/admin/tipos-documento/') && method === 'PUT') {
      const id = Number(url.split('/').pop());
      const idx = tiposState.findIndex((t) => t.idTipoDocumento === id);
      tiposState[idx] = { ...tiposState[idx], ...body };
      return json(tiposState[idx]);
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url} ${method}`));
  });
}

function renderPage() {
  return render(
    <MemoryRouter>
      <TiposDocumento />
    </MemoryRouter>
  );
}

describe('TiposDocumento (RRHH)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('lista tipos incluyendo inactivos', async () => {
    mockApi([
      tipo(1, 'Examen Médico', { obligatorio: true, diasAviso: 15, activo: true }),
      tipo(2, 'Tipo Viejo', { obligatorio: false, diasAviso: 30, activo: false }),
    ]);
    renderPage();

    const filas = await screen.findAllByTestId('fila-tipo');
    expect(filas).toHaveLength(2);
    const filaVieja = filas.find((f) => f.textContent?.includes('Tipo Viejo'));
    expect(filaVieja?.textContent).toContain('Inactivo');
    expect(filaVieja?.textContent).toContain('No');
    expect(filaVieja?.textContent).toContain('30');
    const filaExamen = filas.find((f) => f.textContent?.includes('Examen Médico'));
    expect(filaExamen?.textContent).toContain('Activo');
  });

  it('crear tipo envía POST y refresca la tabla', async () => {
    mockApi([tipo(1, 'Examen Médico')]);
    const user = userEvent.setup();
    renderPage();

    await screen.findByTestId('fila-tipo');
    await user.click(screen.getByRole('button', { name: 'Nuevo tipo' }));

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText('Nuevo tipo de documento')).toBeDefined();

    await user.type(within(dialogo).getByLabelText('Nombre'), 'Certificado Altura');
    const dias = within(dialogo).getByLabelText('Días de aviso');
    await user.clear(dias);
    await user.type(dias, '30');
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }));

    await waitFor(() =>
      expect(
        peticiones.some(
          (p) => p.method === 'POST' && p.url.endsWith('/api/admin/tipos-documento')
        )
      ).toBe(true)
    );
    const post = peticiones.find((p) => p.method === 'POST');
    expect(post!.body).toEqual({
      nombre: 'Certificado Altura',
      descripcion: null,
      obligatorio: true,
      diasAviso: 30,
    });

    expect(await screen.findByText('Certificado Altura')).toBeDefined();
  });

  it('editar tipo con cambio de activo envía PUT y PATCH', async () => {
    mockApi([tipo(1, 'Examen Médico', { activo: true, diasAviso: 15 })]);
    const user = userEvent.setup();
    renderPage();

    const fila = await screen.findByTestId('fila-tipo');
    await user.click(within(fila).getByRole('button', { name: 'Editar' }));

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText('Editar tipo de documento')).toBeDefined();

    const nombre = within(dialogo).getByLabelText('Nombre') as HTMLInputElement;
    await user.clear(nombre);
    await user.type(nombre, 'Examen Médico Anual');
    await user.click(within(dialogo).getByLabelText('Activo'));
    await user.click(within(dialogo).getByRole('button', { name: 'Guardar' }));

    await waitFor(() =>
      expect(
        peticiones.some(
          (p) => p.method === 'PUT' && p.url.includes('/api/admin/tipos-documento/1')
        )
      ).toBe(true)
    );
    const put = peticiones.find((p) => p.method === 'PUT');
    expect(put!.body).toMatchObject({
      nombre: 'Examen Médico Anual',
      obligatorio: true,
      diasAviso: 15,
    });

    await waitFor(() =>
      expect(
        peticiones.some(
          (p) =>
            p.method === 'PATCH' && p.url.includes('/api/admin/tipos-documento/1/activo')
        )
      ).toBe(true)
    );
    const patch = peticiones.find((p) => p.method === 'PATCH');
    expect(patch!.body).toEqual({ activo: false });

    expect(await screen.findByText('Inactivo')).toBeDefined();
  });

  it('toggle desactivar envía PATCH activo false', async () => {
    mockApi([tipo(1, 'Examen Médico', { activo: true })]);
    const user = userEvent.setup();
    renderPage();

    const fila = await screen.findByTestId('fila-tipo');
    await user.click(within(fila).getByRole('button', { name: 'Desactivar' }));

    await waitFor(() =>
      expect(peticiones.some((p) => p.method === 'PATCH')).toBe(true)
    );
    const patch = peticiones.find((p) => p.method === 'PATCH');
    expect(patch!.url).toContain('/api/admin/tipos-documento/1/activo');
    expect(patch!.body).toEqual({ activo: false });

    expect(await screen.findByText('Inactivo')).toBeDefined();
    expect(await screen.findByRole('button', { name: 'Activar' })).toBeDefined();
  });
});
