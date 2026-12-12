import { useState } from 'react';
import type { FormEvent } from 'react';
import { apiFetch } from '@/lib/apiClient';
import {
  CredencialVerificacion,
  mapearErrorVerificacion,
} from '@/components/garita/CredencialVerificacion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { VerificacionResponse } from '@/types';

export default function BusquedaDni() {
  const [dni, setDni] = useState('');
  const [resultado, setResultado] = useState<VerificacionResponse | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function buscar(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setResultado(null);

    if (!/^\d{7,8}$/.test(dni)) {
      setError('El DNI debe tener 7 u 8 dígitos.');
      return;
    }

    setBuscando(true);
    try {
      const data = await apiFetch<VerificacionResponse>(
        `/api/verificacion/dni/${dni}`
      );
      setResultado(data);
    } catch (e) {
      setError(mapearErrorVerificacion(e));
    } finally {
      setBuscando(false);
    }
  }

  return (
    <div className="flex min-h-screen items-start justify-center bg-[#0f2e5a] px-4 py-8">
      <div className="w-full max-w-md">
        <h1 className="mb-1 text-center text-lg font-bold text-white">
          Verificación por DNI
        </h1>
        <p className="mb-4 text-center text-xs text-blue-200">
          Búsqueda de contingencia para la garita
        </p>

        <form
          onSubmit={buscar}
          className="rounded-xl bg-white p-4 shadow-lg"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="dni" className="text-sm font-medium">
              DNI
            </label>
            <div className="flex gap-2">
              <Input
                id="dni"
                inputMode="numeric"
                placeholder="30123456"
                value={dni}
                onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
              />
              <Button type="submit" disabled={buscando} className="bg-[#0f2e5a]">
                {buscando ? 'Buscando…' : 'Verificar'}
              </Button>
            </div>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          )}
        </form>

        {resultado && (
          <div className="mt-4">
            <CredencialVerificacion resultado={resultado} />
          </div>
        )}
      </div>
    </div>
  );
}
