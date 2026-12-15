import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider, useToast } from './toast';

function DemoTrigger() {
  const { toast } = useToast();
  return (
    <button
      type="button"
      onClick={() =>
        toast({
          title: 'Guardado',
          description: 'Documento actualizado correctamente.',
          variant: 'success',
        })
      }
    >
      Lanzar toast
    </button>
  );
}

describe('ToastProvider / useToast', () => {
  it('muestra la notificación dentro de ToastProvider y permite cerrarla', async () => {
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <DemoTrigger />
      </ToastProvider>
    );

    await user.click(screen.getByRole('button', { name: 'Lanzar toast' }));

    expect(screen.getByRole('status')).toBeDefined();
    expect(screen.getByText('Guardado')).toBeDefined();
    expect(
      screen.getByText('Documento actualizado correctamente.')
    ).toBeDefined();

    await user.click(
      screen.getByRole('button', { name: 'Cerrar notificación' })
    );
    expect(screen.queryByText('Guardado')).toBeNull();
  });

  it('devuelve un fallback seguro sin lanzar error fuera de ToastProvider', async () => {
    const user = userEvent.setup();
    render(<DemoTrigger />);

    await expect(
      user.click(screen.getByRole('button', { name: 'Lanzar toast' }))
    ).resolves.toBeUndefined();
  });
});
