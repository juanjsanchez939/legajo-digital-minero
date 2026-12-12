import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch } from '@/lib/apiClient';
import {
  CredencialVerificacion,
  mapearErrorVerificacion,
} from '@/components/garita/CredencialVerificacion';
import type { VerificacionResponse } from '@/types';

export default function Verificacion() {
  const { qrToken } = useParams();
  const [resultado, setResultado] = useState<VerificacionResponse | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    void (async () => {
      try {
        const data = await apiFetch<VerificacionResponse>(
          `/api/verificacion/qr/${qrToken}`
        );
        if (!cancelado) setResultado(data);
      } catch (e) {
        if (!cancelado) setError(mapearErrorVerificacion(e));
      } finally {
        if (!cancelado) setCargando(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [qrToken]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f2e5a] px-4 py-8">
      <div className="w-full max-w-md">
        <h1 className="mb-4 text-center text-lg font-bold text-white">
          Legajo Minero — Verificación
        </h1>
        {cargando ? (
          <p className="rounded-xl bg-white p-6 text-center text-sm text-slate-500 shadow-lg">
            Verificando credencial…
          </p>
        ) : error ? (
          <p
            role="alert"
            className="rounded-xl bg-white p-6 text-center text-sm text-red-600 shadow-lg"
          >
            {error}
          </p>
        ) : (
          resultado && <CredencialVerificacion resultado={resultado} />
        )}
      </div>
    </div>
  );
}
