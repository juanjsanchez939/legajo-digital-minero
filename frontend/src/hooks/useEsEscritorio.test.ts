import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useEsEscritorio } from './useEsEscritorio';

function mockMatchMedia(inicial: boolean) {
  let listener: ((event: MediaQueryListEvent) => void) | null = null;

  const mediaQueryList = {
    matches: inicial,
    media: '(min-width: 1024px)',
    onchange: null,
    addEventListener: vi.fn((_event: string, cb: (e: MediaQueryListEvent) => void) => {
      listener = cb;
    }),
    removeEventListener: vi.fn(() => {
      listener = null;
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockReturnValue(mediaQueryList),
  });

  return {
    mediaQueryList,
    emitirCambio(matches: boolean) {
      mediaQueryList.matches = matches;
      listener?.({ matches } as MediaQueryListEvent);
    },
  };
}

describe('useEsEscritorio', () => {
  const originalMatchMedia = window.matchMedia;

  afterEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: originalMatchMedia,
    });
    vi.restoreAllMocks();
  });

  it('devuelve false cuando matchMedia no está disponible', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: undefined,
    });

    const { result } = renderHook(() => useEsEscritorio());
    expect(result.current).toBe(false);
  });

  it('devuelve true en escritorio (>= 1024px) y false en móvil', () => {
    mockMatchMedia(true);
    const desktop = renderHook(() => useEsEscritorio());
    expect(desktop.result.current).toBe(true);

    mockMatchMedia(false);
    const mobile = renderHook(() => useEsEscritorio());
    expect(mobile.result.current).toBe(false);
  });

  it('actualiza el valor cuando cambia el viewport y limpia el listener al desmontar', () => {
    const { mediaQueryList, emitirCambio } = mockMatchMedia(false);
    const { result, unmount } = renderHook(() => useEsEscritorio());
    expect(result.current).toBe(false);

    act(() => {
      emitirCambio(true);
    });
    expect(result.current).toBe(true);

    unmount();
    expect(mediaQueryList.removeEventListener).toHaveBeenCalledTimes(1);
  });
});
