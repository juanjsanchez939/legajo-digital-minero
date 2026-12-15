import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button } from './button';
import { Card, CardContent, CardTitle } from './card';
import { Select } from './select';
import { Textarea } from './textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './dialog';

describe('UI Primitives', () => {
  it('Button renderiza variantes default y destructive y soporta disabled', () => {
    render(
      <div>
        <Button>Guardar</Button>
        <Button variant="destructive" disabled>
          Eliminar
        </Button>
      </div>
    );

    const guardar = screen.getByRole('button', { name: 'Guardar' });
    const eliminar = screen.getByRole('button', { name: 'Eliminar' });

    expect(guardar).toBeDefined();
    expect(guardar.className).toContain('bg-primary');
    expect(eliminar).toHaveProperty('disabled', true);
    expect(eliminar.className).toContain('bg-destructive');
  });

  it('Card con interactive aplica clases de transición y hover', () => {
    const { container } = render(
      <Card interactive>
        <CardTitle>Documento</CardTitle>
        <CardContent>Detalle</CardContent>
      </Card>
    );

    const card = container.querySelector('[data-slot="card"]');
    expect(card?.className).toContain('transition-all');
    expect(card?.className).toContain('hover:shadow-md');
  });

  it('Select y Textarea reenvían atributos accesibles', () => {
    render(
      <div>
        <Select aria-label="Tipo de documento" aria-invalid="true" disabled>
          <option value="1">Apto médico</option>
        </Select>
        <Textarea aria-label="Observación" aria-invalid="true" disabled />
      </div>
    );

    const select = screen.getByLabelText('Tipo de documento');
    const textarea = screen.getByLabelText('Observación');

    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(select).toHaveProperty('disabled', true);
    expect(textarea.getAttribute('aria-invalid')).toBe('true');
    expect(textarea).toHaveProperty('disabled', true);
  });

  it('Dialog abierto muestra título, contenido y botón de cierre en español', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Título de prueba</DialogTitle>
          <DialogDescription>Descripción del diálogo</DialogDescription>
          <p>Contenido interno</p>
        </DialogContent>
      </Dialog>
    );

    expect(screen.getByText('Título de prueba')).toBeDefined();
    expect(screen.getByText('Contenido interno')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });
});
