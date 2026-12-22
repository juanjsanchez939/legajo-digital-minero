import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalNuevoTrabajador } from './ModalNuevoTrabajador';

describe('ModalNuevoTrabajador', () => {
  it('valida nombre, DNI, correo, teléfono y contraseña corta sin llamar a onCrear', async () => {
    const onCrear = vi.fn();
    const onCerrar = vi.fn();
    const user = userEvent.setup();

    render(<ModalNuevoTrabajador onCerrar={onCerrar} onCrear={onCrear} />);

    // Nombre vacío
    await user.click(screen.getByRole('button', { name: /crear trabajador/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/nombre/i);
    expect(onCrear).not.toHaveBeenCalled();

    // DNI inválido (muy corto)
    await user.type(screen.getByLabelText(/nombre completo/i), 'Carlos Gómez');
    await user.type(screen.getByLabelText(/^dni$/i), '123');
    await user.click(screen.getByRole('button', { name: /crear trabajador/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/dni/i);

    // Correo inválido
    await user.clear(screen.getByLabelText(/^dni$/i));
    await user.type(screen.getByLabelText(/^dni$/i), '30123456');
    await user.type(screen.getByLabelText(/correo electrónico/i), 'no-es-correo');
    await user.click(screen.getByRole('button', { name: /crear trabajador/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/correo/i);

    // Contraseña corta
    await user.clear(screen.getByLabelText(/correo electrónico/i));
    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'carlos@minera.com.ar'
    );
    await user.type(screen.getByLabelText(/teléfono/i), '264 5551234');
    await user.type(screen.getByLabelText(/contraseña inicial/i), '1234');
    await user.click(screen.getByRole('button', { name: /crear trabajador/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/8 caracteres/i);
    expect(onCrear).not.toHaveBeenCalled();
  });

  it('envía los datos sanitizados y muestra la clave inicial generada', async () => {
    const onCrear = vi.fn().mockResolvedValue({
      idUsuario: 99,
      nombreCompleto: 'Carlos Gómez',
      dni: '30123456',
      email: 'carlos@minera.com.ar',
      rol: 'TRABAJADOR',
      contrasenaInicial: 'TempMinero2026!',
    });
    const onCerrar = vi.fn();
    const user = userEvent.setup();

    render(<ModalNuevoTrabajador onCerrar={onCerrar} onCrear={onCrear} />);

    await user.type(screen.getByLabelText(/nombre completo/i), '  Carlos Gómez  ');
    await user.type(screen.getByLabelText(/^dni$/i), '30.123.456');
    await user.type(screen.getByLabelText(/teléfono/i), '264 5551234');
    await user.type(
      screen.getByLabelText(/correo electrónico/i),
      'carlos@minera.com.ar'
    );
    await user.type(screen.getByLabelText(/especialidad/i), 'Chofer 4x4');
    await user.click(screen.getByRole('button', { name: /crear trabajador/i }));

    expect(onCrear).toHaveBeenCalledWith({
      nombreCompleto: 'Carlos Gómez',
      dni: '30123456',
      email: 'carlos@minera.com.ar',
      telefono: '264 5551234',
      especialidad: 'Chofer 4x4',
      contrasena: undefined,
    });
    expect(await screen.findByText('TempMinero2026!')).toBeDefined();

    await user.click(screen.getByRole('button', { name: /listo/i }));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });

  it('cierra al presionar Escape', () => {
    const onCerrar = vi.fn();
    render(<ModalNuevoTrabajador onCerrar={onCerrar} onCrear={vi.fn()} />);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onCerrar).toHaveBeenCalledTimes(1);
  });
});
