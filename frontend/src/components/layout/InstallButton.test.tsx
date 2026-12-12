import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InstallButton } from './InstallButton';

interface EventoInstalacion extends Event {
  prompt: ReturnType<typeof vi.fn>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function emitirBeforeInstallPrompt(outcome: 'accepted' | 'dismissed' = 'accepted') {
  const evento = new Event('beforeinstallprompt') as EventoInstalacion;
  evento.prompt = vi.fn().mockResolvedValue(undefined);
  evento.userChoice = Promise.resolve({ outcome });
  act(() => {
    window.dispatchEvent(evento);
  });
  return evento;
}

describe('InstallButton', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('no se muestra antes de beforeinstallprompt', () => {
    render(<InstallButton />);
    expect(screen.queryByRole('button', { name: /instalar app/i })).toBeNull();
  });

  it('se muestra al capturar beforeinstallprompt', () => {
    render(<InstallButton />);
    emitirBeforeInstallPrompt();

    expect(screen.getByRole('button', { name: /instalar app/i })).toBeDefined();
  });

  it('al hacer clic invoca prompt y se oculta si el usuario acepta', async () => {
    const user = userEvent.setup();
    render(<InstallButton />);
    const evento = emitirBeforeInstallPrompt('accepted');

    await user.click(screen.getByRole('button', { name: /instalar app/i }));

    await waitFor(() => expect(evento.prompt).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /instalar app/i })).toBeNull()
    );
  });

  it('si el usuario rechaza, el botón sigue visible', async () => {
    const user = userEvent.setup();
    render(<InstallButton />);
    const evento = emitirBeforeInstallPrompt('dismissed');

    await user.click(screen.getByRole('button', { name: /instalar app/i }));

    await waitFor(() => expect(evento.prompt).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: /instalar app/i })).toBeDefined();
  });

  it('se oculta al dispararse appinstalled', () => {
    render(<InstallButton />);
    emitirBeforeInstallPrompt();
    expect(screen.getByRole('button', { name: /instalar app/i })).toBeDefined();

    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });
    expect(screen.queryByRole('button', { name: /instalar app/i })).toBeNull();
  });
});
