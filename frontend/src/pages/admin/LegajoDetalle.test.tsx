import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LegajoDetalle from './LegajoDetalle';
import type {
  Documento,
  LegajoDetalle as LegajoDetalleTipo,
} from '@/types';

const docPendiente: Documento = {
  idDocumento: 10,
  idTipoDocumento: 1,
  tipoNombre: 'Examen Médico',
  obligatorio: true,
  tieneVencimiento: true,
  fechaVencimiento: '2030-01-01',
  estado: 'VIGENTE',
  estadoRevision: 'PENDIENTE',
  nombreArchivo: 'examen.pdf',
  fechaActualizacion: new Date().toISOString(),
};

const faltante = {
  idTipoDocumento: 2,
  nombre: 'Carnet de Conducir',
  obligatorio: true,
  diasAviso: 15,
};

function detalleFixture(
  overrides: Partial<LegajoDetalleTipo> = {}
): LegajoDetalleTipo {
  return {
    idUsuario: 7,
    nombreCompleto: 'Juan Perez',
    dni: '30123456',
    email: 'juan@test.com',
    telefono: '2641234567',
    especialidad: 'Operador',
    activo: true,
    rol: 'TRABAJADOR',
    fechaRegistro: new Date().toISOString(),
    semaforo: 'AMARILLO',
    motivo: 'HAY DOCUMENTOS PENDIENTES DE REVISIÓN',
    contadores: {
      vigentes: 1,
      proximos: 0,
      vencidos: 0,
      pendientes: 1,
      observados: 0,
      faltantes: 1,
    },
    documentos: [docPendiente],
    documentosFaltantes: [faltante],
    ultimasVerificaciones: [
      {
        idVerificacion: 1,
        metodo: 'QR',
        estadoVerificado: 'AMARILLO',
        fechaVerificacion: new Date().toISOString(),
        ipVerificador: '10.0.0.5',
      },
    ],
    ...overrides,
  };
}

interface EstadoMock {
  detalle: LegajoDetalleTipo;
  peticiones: Array<{ url: string; method: string; body?: unknown }>;
}

function json(data: unknown, status = 200) {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(data),
  });
}

function mockApi(estado: EstadoMock) {
  globalThis.fetch = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    estado.peticiones.push({ url, method, body: init?.body ?? undefined });

    if (url.includes('/estado-laboral') && method === 'PATCH') {
      const body = JSON.parse(init?.body as string);
      estado.detalle = { ...estado.detalle, activo: body.activo };
      return json(estado.detalle);
    }
    if (url.includes('/notificar') && method === 'POST') {
      return json(undefined, 204);
    }
    if (url.includes('/revisar') && method === 'PATCH') {
      const body = JSON.parse(init?.body as string);
      estado.detalle = {
        ...estado.detalle,
        documentos: estado.detalle.documentos.map((d) =>
          d.idDocumento === 10
            ? {
                ...d,
                estadoRevision: body.estadoRevision,
                observacionRrhh: body.observacionRrhh,
              }
            : d
        ),
      };
      return json(estado.detalle.documentos[0]);
    }
    if (url.includes('/documentos') && method === 'POST') {
      return json({ ...docPendiente, idDocumento: 11 }, 201);
    }
    if (url.includes('/api/admin/trabajadores/7')) {
      return json(estado.detalle);
    }
    return Promise.reject(new Error(`Ruta no mockeada: ${url}`));
  });
}

function renderLegajo() {
  return render(
    <MemoryRouter initialEntries={['/admin/trabajadores/7']}>
      <Routes>
        <Route path="/admin/trabajadores/:id" element={<LegajoDetalle />} />
      </Routes>
    </MemoryRouter>
  );
}

function fechaEnDias(dias: number): string {
  return new Date(Date.now() + dias * 86400_000).toISOString().slice(0, 10);
}

describe('LegajoDetalle (RRHH)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    window.confirm = vi.fn(() => true);
  });

  it('muestra datos, semáforo, documentos, faltantes e historial', async () => {
    const estado: EstadoMock = { detalle: detalleFixture(), peticiones: [] };
    mockApi(estado);
    renderLegajo();

    expect(await screen.findByText('Juan Perez')).toBeDefined();
    expect(screen.getByText(/30123456/)).toBeDefined();
    expect(screen.getByText('HAY DOCUMENTOS PENDIENTES DE REVISIÓN')).toBeDefined();

    const cargados = screen.getByTestId('documentos-cargados');
    const filaDoc = within(cargados).getByTestId('documento-admin');
    expect(filaDoc.textContent).toContain('Examen Médico');
    expect(filaDoc.textContent).toContain('En revisión');

    const faltantes = screen.getByTestId('documentos-faltantes');
    const filaFaltante = within(faltantes).getByTestId('faltante-admin');
    expect(filaFaltante.textContent).toContain('Carnet de Conducir');
    expect(filaFaltante.textContent).toContain('Faltante');

    const historial = screen.getByTestId('historial-verificaciones');
    expect(historial.textContent).toContain('QR');
    expect(historial.textContent).toContain('10.0.0.5');
  });

  it('validar documento envía PATCH VALIDADO y refresca', async () => {
    const estado: EstadoMock = { detalle: detalleFixture(), peticiones: [] };
    mockApi(estado);
    const user = userEvent.setup();
    renderLegajo();

    const fila = await screen.findByTestId('documento-admin');
    await user.click(within(fila).getByRole('button', { name: 'Validar' }));

    await waitFor(() =>
      expect(
        estado.peticiones.some(
          (p) =>
            p.method === 'PATCH' && p.url.includes('/api/admin/documentos/10/revisar')
        )
      ).toBe(true)
    );
    const patch = estado.peticiones.find((p) => p.url.includes('/revisar'));
    expect(JSON.parse(patch!.body as string)).toEqual({ estadoRevision: 'VALIDADO' });

    await waitFor(() => expect(screen.queryByText('En revisión')).toBeNull());
  });

  it('observar exige motivo y envía OBSERVADO con observacionRrhh', async () => {
    const estado: EstadoMock = { detalle: detalleFixture(), peticiones: [] };
    mockApi(estado);
    const user = userEvent.setup();
    renderLegajo();

    const fila = await screen.findByTestId('documento-admin');
    await user.click(within(fila).getByRole('button', { name: 'Observar' }));

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText('Observar documento')).toBeDefined();

    await user.click(
      within(dialogo).getByRole('button', { name: /confirmar observación/i })
    );
    expect(await within(dialogo).findByText('El motivo es obligatorio.')).toBeDefined();
    expect(estado.peticiones.some((p) => p.url.includes('/revisar'))).toBe(false);

    await user.type(
      within(dialogo).getByLabelText(/motivo de la observación/i),
      'Falta firma del médico'
    );
    await user.click(
      within(dialogo).getByRole('button', { name: /confirmar observación/i })
    );

    await waitFor(() =>
      expect(estado.peticiones.some((p) => p.url.includes('/revisar'))).toBe(true)
    );
    const patch = estado.peticiones.find((p) => p.url.includes('/revisar'));
    expect(JSON.parse(patch!.body as string)).toEqual({
      estadoRevision: 'OBSERVADO',
      observacionRrhh: 'Falta firma del médico',
    });

    expect(await screen.findByText('Observado')).toBeDefined();
    expect(screen.getByText(/falta firma del médico/i)).toBeDefined();
  });

  it('dar de baja pide confirmación y envía PATCH estado-laboral', async () => {
    const estado: EstadoMock = { detalle: detalleFixture(), peticiones: [] };
    mockApi(estado);
    const user = userEvent.setup();
    renderLegajo();

    await screen.findByText('Juan Perez');

    // Si el usuario cancela la confirmación no se llama a la API
    await user.click(screen.getByRole('button', { name: 'Dar de baja' }));
    const dialogoCancelar = await screen.findByRole('dialog');
    await user.click(within(dialogoCancelar).getByRole('button', { name: 'Cancelar' }));
    expect(estado.peticiones.some((p) => p.url.includes('/estado-laboral'))).toBe(
      false
    );

    await user.click(screen.getByRole('button', { name: 'Dar de baja' }));
    const dialogoConfirmar = await screen.findByRole('dialog');
    await user.click(
      within(dialogoConfirmar).getByRole('button', { name: /confirmar baja/i })
    );

    await waitFor(() =>
      expect(estado.peticiones.some((p) => p.url.includes('/estado-laboral'))).toBe(
        true
      )
    );
    const patch = estado.peticiones.find((p) => p.url.includes('/estado-laboral'));
    expect(patch!.method).toBe('PATCH');
    expect(JSON.parse(patch!.body as string)).toEqual({ activo: false });

    expect(await screen.findByRole('button', { name: 'Reactivar' })).toBeDefined();
  });

  it('notificar valida el mensaje y envía POST', async () => {
    const estado: EstadoMock = { detalle: detalleFixture(), peticiones: [] };
    mockApi(estado);
    const user = userEvent.setup();
    renderLegajo();

    await screen.findByText('Juan Perez');
    await user.click(screen.getByRole('button', { name: 'Enviar notificación' }));

    const dialogo = await screen.findByRole('dialog');
    await user.click(within(dialogo).getByRole('button', { name: 'Enviar' }));
    expect(await within(dialogo).findByText('Escribí un mensaje.')).toBeDefined();
    expect(estado.peticiones.some((p) => p.url.includes('/notificar'))).toBe(false);

    await user.type(within(dialogo).getByLabelText('Mensaje'), 'Traé tu carnet');
    await user.click(within(dialogo).getByRole('button', { name: 'Enviar' }));

    await waitFor(() =>
      expect(estado.peticiones.some((p) => p.url.includes('/notificar'))).toBe(true)
    );
    const post = estado.peticiones.find((p) => p.url.includes('/notificar'));
    expect(post!.method).toBe('POST');
    expect(JSON.parse(post!.body as string)).toEqual({ mensaje: 'Traé tu carnet' });

    expect(await screen.findByText('Notificación enviada')).toBeDefined();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('subir documento delegado envía multipart y cierra el modal', async () => {
    const estado: EstadoMock = { detalle: detalleFixture(), peticiones: [] };
    mockApi(estado);
    const user = userEvent.setup();
    renderLegajo();

    const faltantes = await screen.findByTestId('documentos-faltantes');
    await user.click(
      within(faltantes).getByRole('button', { name: 'Subir por RRHH' })
    );

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).getByText(/subir documento por rrhh/i)).toBeDefined();

    const fecha = fechaEnDias(30);
    await user.type(
      within(dialogo).getByLabelText(/^fecha de vencimiento$/i),
      fecha
    );
    await user.upload(
      within(dialogo).getByLabelText(/^archivo$/i),
      new File(['pdf'], 'carnet.pdf', { type: 'application/pdf' })
    );
    await user.click(
      within(dialogo).getByRole('button', { name: /revisar y confirmar/i })
    );

    await waitFor(() =>
      expect(within(dialogo).getByText(/carnet\.pdf/)).toBeDefined()
    );
    await user.click(
      within(dialogo).getByRole('button', { name: /confirmar carga/i })
    );

    await waitFor(() =>
      expect(
        estado.peticiones.some(
          (p) =>
            p.method === 'POST' &&
            p.url.includes('/api/admin/trabajadores/7/documentos')
        )
      ).toBe(true)
    );
    const post = estado.peticiones.find((p) =>
      p.url.includes('/api/admin/trabajadores/7/documentos')
    );
    const body = post!.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('idTipoDocumento')).toBe('2');
    expect(body.get('fechaVencimiento')).toBe(fecha);
    expect((body.get('archivo') as File).name).toBe('carnet.pdf');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
