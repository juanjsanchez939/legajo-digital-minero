import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function RecuperarContrasena() {
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('El correo electrónico no tiene un formato válido.');
      return;
    }

    setEnviando(true);
    try {
      await apiFetch<void>(
        '/api/auth/solicitar-recuperacion',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        },
        { reintentar401: false }
      );
      setEnviado(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al solicitar la recuperación');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f2e5a] px-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-center text-xl text-[#0f2e5a]">
            Recuperar contraseña
          </CardTitle>
        </CardHeader>
        <CardContent>
          {enviado ? (
            <div className="flex flex-col gap-4">
              <div
                role="status"
                className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700"
              >
                Si el correo existe en nuestro sistema, te enviamos un enlace
                para restablecer tu contraseña. Revisá tu casilla y la carpeta
                de spam.
              </div>
              <Link
                to="/login"
                className="text-center text-sm text-blue-700 hover:underline"
              >
                Volver a iniciar sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              {error && (
                <div
                  role="alert"
                  className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="email" className="text-sm font-medium">
                  Correo electrónico
                </label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@minera.com"
                />
              </div>

              <Button type="submit" disabled={enviando} className="bg-[#0f2e5a]">
                {enviando ? 'Enviando…' : 'Enviar enlace'}
              </Button>

              <Link
                to="/login"
                className="text-center text-sm text-blue-700 hover:underline"
              >
                Volver a iniciar sesión
              </Link>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
