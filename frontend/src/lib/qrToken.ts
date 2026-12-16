/**
 * Extrae el token QR desde una URL de verificación (`/verificacion/<token>`)
 * o desde un token UUID/alfanumérico directo.
 */
export function extraerQrToken(valor: string): string | null {
  const limpio = valor.trim();
  if (!limpio) return null;

  // Caso 1: URL completa o ruta relativa con /verificacion/<token>
  const matchRuta = limpio.match(/\/verificacion\/([0-9a-zA-Z_-]{8,64})(?:[/?#]|$)/i);
  if (matchRuta?.[1]) {
    return matchRuta[1];
  }

  // Caso 2: Token directo (ej. UUID sin URL)
  if (/^[0-9a-zA-Z_-]{8,64}$/.test(limpio)) {
    return limpio;
  }

  return null;
}
