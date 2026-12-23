import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthShell } from './AuthShell';

describe('AuthShell', () => {
  it('renderiza variante trabajador por defecto con título, subtítulo, contenido y footer', () => {
    render(
      <AuthShell
        title="Iniciar sesión"
        subtitle="Ingresá con tus datos"
        footer={<div>Pie de prueba</div>}
      >
        <div>Formulario interno</div>
      </AuthShell>
    );

    expect(screen.getByText('Iniciar sesión')).toBeDefined();
    expect(screen.getByText('Ingresá con tus datos')).toBeDefined();
    expect(screen.getByText('Formulario interno')).toBeDefined();
    expect(screen.getByText('Pie de prueba')).toBeDefined();
    expect(screen.getByText('Billetera del Trabajador')).toBeDefined();
  });

  it('renderiza variante rrhh con mensajes corporativos de Recursos Humanos', () => {
    render(
      <AuthShell variant="rrhh" title="Acceso RRHH">
        <div>Form RRHH</div>
      </AuthShell>
    );

    expect(screen.getByText('Acceso RRHH')).toBeDefined();
    expect(screen.getByText('Acceso Corporativo RRHH')).toBeDefined();
    expect(screen.getByText('Padrón operativo en tiempo real')).toBeDefined();
  });
});
