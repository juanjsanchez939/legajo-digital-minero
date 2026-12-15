import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FileText, Users } from 'lucide-react';
import { StatusBadge, type StatusBadgeVariant } from './status-badge';
import { ConfirmDialog } from './confirm-dialog';
import { AlertBanner } from './alert-banner';
import { EmptyState } from './empty-state';
import { Skeleton } from './skeleton';
import { PageHeader } from './page-header';
import { Button } from './button';

describe('Enterprise UI Components', () => {
  it('StatusBadge renderiza etiquetas en español con ícono SVG y sin emojis', () => {
    const casos: Array<[StatusBadgeVariant, string]> = [
      ['VERDE', 'Apto'],
      ['AMARILLO', 'Atención'],
      ['ROJO', 'No apto'],
      ['VIGENTE', 'Vigente'],
      ['PROXIMO', 'Próximo a vencer'],
      ['VENCIDO', 'Vencido'],
      ['VALIDADO', 'Validado'],
      ['PENDIENTE', 'Pendiente'],
      ['OBSERVADO', 'Observado'],
      ['INACTIVO', 'Inactivo'],
    ];

    const { container } = render(
      <div>
        {casos.map(([status]) => (
          <StatusBadge key={status} status={status} />
        ))}
      </div>
    );

    for (const [, etiqueta] of casos) {
      expect(screen.getByText(etiqueta)).toBeDefined();
    }

    const svgs = container.querySelectorAll('svg');
    expect(svgs.length).toBe(casos.length);
    expect(container.textContent).not.toMatch(/[🟢🟡🟠🔴]/u);
  });

  it('ConfirmDialog dispara onConfirm, cierra al cancelar y deshabilita botones en loading', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();

    const { rerender } = render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Dar de baja trabajador"
        description="El acceso por QR quedará bloqueado de inmediato."
        confirmLabel="Dar de baja"
        variant="destructive"
        onConfirm={onConfirm}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Dar de baja' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Dar de baja trabajador"
        description="El acceso por QR quedará bloqueado de inmediato."
        confirmLabel="Dar de baja"
        variant="destructive"
        loading
        onConfirm={onConfirm}
      />
    );

    const btnConfirmar = screen.getByRole('button', { name: 'Dar de baja' });
    const btnCancelar = screen.getByRole('button', { name: 'Cancelar' });
    expect(btnConfirmar).toHaveProperty('disabled', true);
    expect(btnCancelar).toHaveProperty('disabled', true);
  });

  it('AlertBanner usa role="alert" para error/warning y role="status" para info/success', () => {
    render(
      <div>
        <AlertBanner variant="error" title="Error">
          No se pudo guardar
        </AlertBanner>
        <AlertBanner variant="warning">Documento próximo a vencer</AlertBanner>
        <AlertBanner variant="info">Datos sincronizados</AlertBanner>
        <AlertBanner variant="success">Cambios aplicados</AlertBanner>
      </div>
    );

    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(screen.getAllByRole('status')).toHaveLength(2);
  });

  it('EmptyState muestra título, descripción y acción opcional', () => {
    render(
      <EmptyState
        icon={FileText}
        title="Sin documentos"
        description="Todavía no cargaste certificados."
        action={<Button>Cargar documento</Button>}
      />
    );

    expect(screen.getByText('Sin documentos')).toBeDefined();
    expect(screen.getByText('Todavía no cargaste certificados.')).toBeDefined();
    expect(
      screen.getByRole('button', { name: 'Cargar documento' })
    ).toBeDefined();
  });

  it('Skeleton renderiza con aria-hidden y clase animate-shimmer', () => {
    const { container } = render(<Skeleton className="h-6 w-32" />);
    const el = container.querySelector('[data-slot="skeleton"]');

    expect(el?.getAttribute('aria-hidden')).toBe('true');
    expect(el?.className).toContain('animate-shimmer');
  });

  it('PageHeader renderiza h1, subtítulo y acciones', () => {
    render(
      <PageHeader
        icon={Users}
        title="Padrón de trabajadores"
        subtitle="Estado de aptitud en tiempo real"
        actions={<Button>Exportar CSV</Button>}
      />
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Padrón de trabajadores' })
    ).toBeDefined();
    expect(screen.getByText('Estado de aptitud en tiempo real')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeDefined();
  });
});
