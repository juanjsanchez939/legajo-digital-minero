import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Verificacion from './Verificacion';
import BusquedaDni from './BusquedaDni';
import type { VerificacionResponse } from '@/types';

const QR_TOKEN = '3f2b8c1e-9d4a-4e6f-8a2b-1c2d3e4f5a6b';

const resultadoVerde: VerificacionResponse = {
  nombreCompleto: 'Juan Perez',
  dniEnmascarado: '**.***.456',
  especialidad: 'Operador',
  fotoPerfilUrl: undefined,
  activo: true,
  semaforoGeneral: 'VERDE',
  motivo: undefined,
  fechaHoraConsultaUtc: new Date().toISOString(),
  documentos: [
    {
      tipoNombre: 'Libreta Sanitaria',
      estadoVigencia: 'VIGENTE',
      estadoRevision: 'VALIDADO',
      fechaVencimiento: '2030-01-01',
    },
  ],
};

const resultadoInactivo: VerificacionResponse = {
  ...resultadoVerde,
  activo: false,
  semaforoGeneral: 'ROJO',
  motivo: 'TRABAJADOR INACTIVO / NO HABILITADO',
};

function mockVerificacion(resultado: VerificacionResponse | null) {
  globalThis.fetch = vi.fn().mockImplementation(() => {
    if (resultado === null) {
      return Promise.resolve({
        ok: false,
        status: 404,
        json: () => Promise.resolve({ title: 'Not found', status: 404 }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve(resultado),
    });
  });
}

function renderVerificacion() {
  return render(
    <MemoryRouter initialEntries={[`/verificacion/${QR_TOKEN}`]}>
      <Routes>
        <Route path="/verificacion/:qrToken" element={<Verificacion />} />
      </Routes>
    </MemoryRouter>
  );
}

function renderBusqueda() {
  return render(
    <MemoryRouter initialEntries={['/garita']}>
      <Routes>
        <Route path="/garita" element={<BusquedaDni />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('Verificación por QR (pública)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('muestra la credencial con semáforo APTO y la tabla de documentos', async () => {
    mockVerificacion(resultadoVerde);
    renderVerificacion();

    expect(await screen.findByText('Juan Perez')).toBeDefined();
    expect(screen.getByText(/\*\*\.\*\*\*\.456/)).toBeDefined();
    expect(screen.getByText('APTO')).toBeDefined();
    expect(screen.getByText('Libreta Sanitaria')).toBeDefined();
    expect(screen.getByText(/consultado/i)).toBeDefined();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `/api/verificacion/qr/${QR_TOKEN}`,
      expect.anything()
    );
  });

  it('trabajador inactivo: muestra TRABAJADOR INACTIVO', async () => {
    mockVerificacion(resultadoInactivo);
    renderVerificacion();

    expect(await screen.findByText('TRABAJADOR INACTIVO')).toBeDefined();
  });

  it('QR inexistente: muestra no encontrado', async () => {
    mockVerificacion(null);
    renderVerificacion();

    expect(await screen.findByText(/no se encontró/i)).toBeDefined();
  });

  it('foto no utilizable: muestra iniciales en vez de una imagen rota', async () => {
    mockVerificacion({
      ...resultadoVerde,
      fotoPerfilUrl: '7_0_3f2b8c1e.jpg', // nombre relativo del storage, no servible por URL
    });
    renderVerificacion();

    expect(await screen.findByText('Juan Perez')).toBeDefined();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('JP')).toBeDefined();
  });
});

describe('Búsqueda por DNI (garita)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('DNI válido: muestra la credencial', async () => {
    mockVerificacion(resultadoVerde);
    const user = userEvent.setup();
    renderBusqueda();

    await user.type(screen.getByLabelText(/^dni$/i), '30123456');
    await user.click(screen.getByRole('button', { name: /verificar/i }));

    expect(await screen.findByText('Juan Perez')).toBeDefined();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      '/api/verificacion/dni/30123456',
      expect.anything()
    );
  });

  it('DNI inválido: error local sin llamar a la API', async () => {
    globalThis.fetch = vi.fn();
    const user = userEvent.setup();
    renderBusqueda();

    await user.type(screen.getByLabelText(/^dni$/i), '123');
    await user.click(screen.getByRole('button', { name: /verificar/i }));

    expect(await screen.findByText(/7 u 8 dígitos/i)).toBeDefined();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('DNI inexistente: muestra no encontrado', async () => {
    mockVerificacion(null);
    const user = userEvent.setup();
    renderBusqueda();

    await user.type(screen.getByLabelText(/^dni$/i), '30123456');
    await user.click(screen.getByRole('button', { name: /verificar/i }));

    expect(await screen.findByText(/no se encontró/i)).toBeDefined();
  });

  it('botón Escanear QR abre el modal del escáner con opción de leer desde imagen', async () => {
    const user = userEvent.setup();
    renderBusqueda();

    await user.click(screen.getByRole('button', { name: /escanear qr/i }));

    expect(
      await screen.findByRole('dialog', { name: /escáner de código qr/i })
    ).toBeDefined();
    expect(screen.getByText(/leer desde imagen/i)).toBeDefined();
  });
});
