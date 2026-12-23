import '@testing-library/jest-dom';
import 'fake-indexeddb/auto';

// Viewport móvil por defecto en jsdom para la PWA mobile-first.
// Los tests que verifican comportamiento de escritorio mockean matchMedia explícitamente.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  configurable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }),
});
