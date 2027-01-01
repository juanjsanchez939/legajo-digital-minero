import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { BadgeNoLeidas } from './BadgeNoLeidas';

describe('BadgeNoLeidas', () => {
  it('no renderiza nada cuando la cantidad es cero', () => {
    const { container } = render(<BadgeNoLeidas cantidad={0} />);
    expect(container.firstChild).toBeNull();
  });

  it('no renderiza nada cuando la cantidad es negativa', () => {
    const { container } = render(<BadgeNoLeidas cantidad={-3} />);
    expect(container.firstChild).toBeNull();
  });

  it('muestra la cantidad y el aria-label accesible cuando hay alertas sin leer', () => {
    render(<BadgeNoLeidas cantidad={5} />);

    const badge = screen.getByTestId('badge-no-leidas');
    expect(badge.textContent).toBe('5');
    expect(badge.getAttribute('aria-label')).toBe('5 alertas sin leer');
  });
});
