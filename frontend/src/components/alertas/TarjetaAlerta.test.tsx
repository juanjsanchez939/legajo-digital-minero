import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TarjetaAlerta } from './TarjetaAlerta';
import type { Alerta } from '@/types';

const alertaBase: Alerta = {
  idAlerta: 42,
  tipo: 'PUSH',
  mensaje: 'Tu licencia 4x4 vence en 7 días.',
  fechaEnvio: '2026-12-27T12:00:00Z',
  fechaLeida: undefined,
  documentoNombre: 'Licencia 4x4',
};

describe('TarjetaAlerta', () => {
  it('renderiza alerta sin leer con botón "Marcar como leída" y dispara callback', async () => {
    const onMarcarLeida = vi.fn();
    const user = userEvent.setup();

    render(
      <TarjetaAlerta alerta={alertaBase} onMarcarLeida={onMarcarLeida} />
    );

    expect(screen.getByText('Tu licencia 4x4 vence en 7 días.')).toBeDefined();
    expect(screen.getByText(/Notificación/)).toBeDefined();
    expect(screen.getByText(/Licencia 4x4/)).toBeDefined();

    await user.click(screen.getByRole('button', { name: /marcar como leída/i }));
    expect(onMarcarLeida).toHaveBeenCalledWith(42);
  });

  it('deshabilita el botón en modo offline', () => {
    render(
      <TarjetaAlerta alerta={alertaBase} offline onMarcarLeida={vi.fn()} />
    );

    const boton = screen.getByRole('button', {
      name: /marcar como leída/i,
    }) as HTMLButtonElement;
    expect(boton.disabled).toBe(true);
  });

  it('oculta el botón cuando la alerta ya fue leída', () => {
    render(
      <TarjetaAlerta
        alerta={{ ...alertaBase, fechaLeida: '2026-12-27T13:00:00Z' }}
        onMarcarLeida={vi.fn()}
      />
    );

    expect(
      screen.queryByRole('button', { name: /marcar como leída/i })
    ).toBeNull();
  });
});
