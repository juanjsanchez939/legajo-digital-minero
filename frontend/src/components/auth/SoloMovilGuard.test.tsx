import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SoloMovilGuard } from './SoloMovilGuard';

function mockViewport(esEscritorio: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches: esEscritorio,
      media: '(min-width: 1024px)',
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  });
}

describe('SoloMovilGuard', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    vi.restoreAllMocks();
  });

  it('permite el acceso y renderiza el contenido en dispositivos móviles', () => {
    mockViewport(false);

    render(
      <MemoryRouter>
        <SoloMovilGuard>
          <div>Portal del empleado activo</div>
        </SoloMovilGuard>
      </MemoryRouter>
    );

    expect(screen.getByText('Portal del empleado activo')).toBeDefined();
    expect(screen.queryByText(/ingresá desde la app móvil/i)).toBeNull();
  });

  it('bloquea en escritorio y muestra QR, enlace de WhatsApp y accesos a RRHH y Garita', () => {
    mockViewport(true);

    render(
      <MemoryRouter>
        <SoloMovilGuard>
          <div>Portal del empleado activo</div>
        </SoloMovilGuard>
      </MemoryRouter>
    );

    expect(screen.queryByText('Portal del empleado activo')).toBeNull();
    expect(
      screen.getByRole('heading', { name: /ingresá desde la app móvil/i })
    ).toBeDefined();
    expect(
      screen.getByLabelText(/código qr para abrir la app móvil/i)
    ).toBeDefined();

    const linkWhatsapp = screen.getByRole('link', {
      name: /enviar link por whatsapp/i,
    }) as HTMLAnchorElement;
    expect(linkWhatsapp.href).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(linkWhatsapp.href)).toContain('/login');

    expect(screen.getByRole('link', { name: /acceso rrhh/i })).toBeDefined();
    expect(screen.getByRole('link', { name: /control de garita/i })).toBeDefined();
  });

  it('permite copiar el enlace de la app al portapapeles', async () => {
    mockViewport(true);
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');

    render(
      <MemoryRouter>
        <SoloMovilGuard>
          <div>Portal del empleado activo</div>
        </SoloMovilGuard>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /copiar enlace/i }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('/login'));
    expect(await screen.findByText(/enlace copiado/i)).toBeDefined();
  });
});
