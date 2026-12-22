import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useEscapeClose } from './useEscapeClose';

describe('useEscapeClose', () => {
  it('llama a onClose al presionar Escape cuando está habilitado', () => {
    const onClose = vi.fn();
    renderHook(() => useEscapeClose(onClose, true));

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('no llama a onClose con otras teclas', () => {
    const onClose = vi.fn();
    renderHook(() => useEscapeClose(onClose, true));

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('no llama a onClose cuando enabled es false', () => {
    const onClose = vi.fn();
    renderHook(() => useEscapeClose(onClose, false));

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('limpia el listener de teclado al desmontar', () => {
    const onClose = vi.fn();
    const { unmount } = renderHook(() => useEscapeClose(onClose, true));

    unmount();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onClose).not.toHaveBeenCalled();
  });
});
