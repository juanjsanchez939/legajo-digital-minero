import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Loader2, Mail } from 'lucide-react';
import { apiFetch } from '@/lib/apiClient';
import { AuthShell } from '@/components/auth/AuthShell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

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
      setError(
        e instanceof Error ? e.message : 'Error al solicitar la recuperación'
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <AuthShell
      title="Recuperar contraseña"
      subtitle="Te enviaremos un enlace temporal (válido por 1 hora) a tu correo registrado."
    >
      {enviado ? (
        <div className="flex flex-col gap-5">
          <AlertBanner variant="success" title="Solicitud enviada">
            Si el correo existe en nuestro sistema, te enviamos un enlace para
            restablecer tu contraseña. Revisá tu casilla y la carpeta de spam.
          </AlertBanner>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-mining-800 hover:text-mining-950 hover:underline"
          >
            <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
            Volver a iniciar sesión
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && <AlertBanner variant="error">{error}</AlertBanner>}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className="text-sm font-medium text-foreground">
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

          <Button type="submit" size="lg" disabled={enviando} className="w-full">
            {enviando ? (
              <>
                <Loader2
                  size={16}
                  strokeWidth={1.75}
                  className="animate-spin"
                  aria-hidden="true"
                />
                Enviando…
              </>
            ) : (
              <>
                <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
                Enviar enlace
              </>
            )}
          </Button>

          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-1.5 pt-1 text-sm font-medium text-mining-800 hover:text-mining-950 hover:underline"
          >
            <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
            Volver a iniciar sesión
          </Link>
        </form>
      )}
    </AuthShell>
  );
}
