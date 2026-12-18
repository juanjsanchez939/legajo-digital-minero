import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { apiFetch } from '@/lib/apiClient';
import { AuthShell } from '@/components/auth/AuthShell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function RestablecerContrasena() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [nuevaContrasena, setNuevaContrasena] = useState('');
  const [confirmarContrasena, setConfirmarContrasena] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (nuevaContrasena.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (nuevaContrasena !== confirmarContrasena) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setEnviando(true);
    try {
      await apiFetch<void>(
        '/api/auth/restablecer-contrasena',
        {
          method: 'POST',
          body: JSON.stringify({
            token,
            nuevaContrasena,
          }),
        },
        { reintentar401: false }
      );
      setListo(true);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Error al restablecer la contraseña'
      );
    } finally {
      setEnviando(false);
    }
  }

  const enlaceInvalido = token.length === 0;

  return (
    <AuthShell
      title="Restablecer contraseña"
      subtitle="Ingresá tu nueva contraseña. El enlace es válido por 1 hora."
    >
      {listo ? (
        <div className="flex flex-col gap-5">
          <AlertBanner variant="success" title="Contraseña actualizada">
            Ya podés iniciar sesión con tu nueva contraseña.
          </AlertBanner>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-mining-800 hover:text-mining-950 hover:underline"
          >
            <ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />
            Ir a iniciar sesión
          </Link>
        </div>
      ) : enlaceInvalido ? (
        <div className="flex flex-col gap-5">
          <AlertBanner variant="warning" title="El enlace no es válido">
            El enlace no tiene un token válido. Pedí uno nuevo desde la
            pantalla de recuperación.
          </AlertBanner>
          <Link
            to="/recuperar"
            className="inline-flex items-center justify-center gap-2 text-sm font-semibold text-mining-800 hover:text-mining-950 hover:underline"
          >
            <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
            Pedir un nuevo enlace
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && <AlertBanner variant="error">{error}</AlertBanner>}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="nueva-contrasena"
              className="text-sm font-medium text-foreground"
            >
              Nueva contraseña
            </label>
            <Input
              id="nueva-contrasena"
              type="password"
              autoComplete="new-password"
              value={nuevaContrasena}
              onChange={(e) => setNuevaContrasena(e.target.value)}
              placeholder="Mínimo 8 caracteres"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="confirmar-contrasena"
              className="text-sm font-medium text-foreground"
            >
              Confirmar nueva contraseña
            </label>
            <Input
              id="confirmar-contrasena"
              type="password"
              autoComplete="new-password"
              value={confirmarContrasena}
              onChange={(e) => setConfirmarContrasena(e.target.value)}
              placeholder="Repetí la contraseña"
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
                Guardando…
              </>
            ) : (
              <>
                <KeyRound size={16} strokeWidth={1.75} aria-hidden="true" />
                Guardar contraseña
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
