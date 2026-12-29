import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { RelojVivo } from './RelojVivo';

describe('RelojVivo', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('muestra la hora en zona horaria de San Juan y se actualiza cada segundo', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-29T15:00:00Z')); // 12:00:00 UTC-3

    render(<RelojVivo />);
    expect(screen.getByText(/12:00:00/)).toBeDefined();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText(/12:00:01/)).toBeDefined();
  });

  it('muestra la fecha cuando conFecha es true', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-29T15:05:09Z')); // 29/12/2026 12:05:09 UTC-3

    render(<RelojVivo conFecha />);
    expect(screen.getByText(/29\/12\/2026.*12:05:09/)).toBeDefined();
  });

  it('muestra el indicador luminoso cuando conPulso es true', () => {
    const { container } = render(<RelojVivo conPulso />);
    expect(container.querySelector('.animate-pulse-soft')).not.toBeNull();
  });
});
