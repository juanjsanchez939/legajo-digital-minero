import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ContadoresRapidos } from './ContadoresRapidos';

describe('ContadoresRapidos', () => {
  it('renderiza los 3 contadores con sus valores y etiquetas en español', () => {
    render(
      <ContadoresRapidos
        vigentes={6}
        proximosRevision={2}
        vencidosFaltantes={1}
      />
    );

    expect(screen.getByTestId('contador-vigentes').textContent).toContain('6');
    expect(screen.getByTestId('contador-vigentes').textContent).toContain('Vigentes');

    expect(screen.getByTestId('contador-proximos').textContent).toContain('2');
    expect(screen.getByTestId('contador-proximos').textContent).toContain(
      'Próximos / En revisión'
    );

    expect(screen.getByTestId('contador-vencidos').textContent).toContain('1');
    expect(screen.getByTestId('contador-vencidos').textContent).toContain(
      'Vencidos / Faltantes'
    );
  });

  it('soporta valores en cero correctamente', () => {
    render(
      <ContadoresRapidos
        vigentes={0}
        proximosRevision={0}
        vencidosFaltantes={0}
      />
    );

    expect(screen.getByTestId('contador-vigentes').textContent).toContain('0');
    expect(screen.getByTestId('contador-proximos').textContent).toContain('0');
    expect(screen.getByTestId('contador-vencidos').textContent).toContain('0');
  });
});
