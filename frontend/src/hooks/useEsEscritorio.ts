import { useEffect, useState } from 'react';

const MEDIA_QUERY_ESCRITORIO = '(min-width: 1024px)';

function consultarEsEscritorio(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(MEDIA_QUERY_ESCRITORIO).matches;
}

/**
 * Detecta si la aplicación se está visualizando en una pantalla de escritorio (>= 1024px).
 * Se actualiza de forma reactiva si cambia el tamaño de la ventana.
 */
export function useEsEscritorio(): boolean {
  const [esEscritorio, setEsEscritorio] = useState<boolean>(consultarEsEscritorio);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia(MEDIA_QUERY_ESCRITORIO);
    const actualizar = (event: MediaQueryListEvent) => {
      setEsEscritorio(event.matches);
    };

    mediaQuery.addEventListener('change', actualizar);
    return () => {
      mediaQuery.removeEventListener('change', actualizar);
    };
  }, []);

  return esEscritorio;
}
