import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { AuthShell } from '@/components/auth/AuthShell';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function Registro() {
  const { registrar, error } = useAuth();
  const navigate = useNavigate();
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [dni, setDni] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [especialidad, setEspecialidad] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const [consentimiento, setConsentimiento] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function validar(): string | null {
    if (nombreCompleto.trim().length < 3 || nombreCompleto.trim().length > 100) {
      return 'El nombre debe tener entre 3 y 100 caracteres.';
    }
    if (!/^\d{7,8}$/.test(dni)) {
      return 'El DNI debe tener 7 u 8 dígitos.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'El correo electrónico no tiene un formato válido.';
    }
    if (!/^[0-9+\-\s()]{6,20}$/.test(telefono)) {
      return 'El teléfono no tiene un formato válido.';
    }
    if (contrasena.length < 8) {
      return 'La contraseña debe tener al menos 8 caracteres.';
    }
    if (!consentimiento) {
      return 'Debés aceptar el consentimiento de datos personales.';
    }
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problema = validar();
    setErrorLocal(problema);
    if (problema) return;

    setEnviando(true);
    const ok = await registrar({
      nombreCompleto: nombreCompleto.trim(),
      dni,
      email: email.trim(),
      telefono,
      especialidad: especialidad.trim() || undefined,
      contrasena,
      aceptaConsentimientoDatos: consentimiento,
    });
    setEnviando(false);
    if (ok) {
      navigate('/dashboard', { replace: true });
    }
  }

  return (
    <AuthShell
      title="Crear cuenta"
      subtitle="Completá tus datos personales para activar tu legajo digital."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {(errorLocal || error) && (
          <AlertBanner variant="error">{errorLocal ?? error}</AlertBanner>
        )}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="nombre" className="text-sm font-medium text-foreground">
            Nombre completo
          </label>
          <Input
            id="nombre"
            autoComplete="name"
            value={nombreCompleto}
            onChange={(e) => setNombreCompleto(e.target.value)}
            placeholder="Juan Pérez"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="dni" className="text-sm font-medium text-foreground">
              DNI
            </label>
            <Input
              id="dni"
              inputMode="numeric"
              maxLength={8}
              value={dni}
              onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
              placeholder="30123456"
              className="font-mono tabular-nums"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="telefono" className="text-sm font-medium text-foreground">
              Teléfono
            </label>
            <Input
              id="telefono"
              type="tel"
              autoComplete="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="264 123456"
            />
          </div>
        </div>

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

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="especialidad"
            className="text-sm font-medium text-foreground"
          >
            Especialidad (opcional)
          </label>
          <Input
            id="especialidad"
            value={especialidad}
            onChange={(e) => setEspecialidad(e.target.value)}
            placeholder="Operador de maquinaria, Chofer 4x4…"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="contrasena"
            className="text-sm font-medium text-foreground"
          >
            Contraseña
          </label>
          <div className="relative">
            <Input
              id="contrasena"
              type={mostrarContrasena ? 'text' : 'password'}
              autoComplete="new-password"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              className="pr-10"
            />
            <button
              type="button"
              onClick={() => setMostrarContrasena((prev) => !prev)}
              aria-label={
                mostrarContrasena
                  ? 'Ocultar contraseña'
                  : 'Mostrar contraseña'
              }
              className="absolute top-1/2 right-2 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {mostrarContrasena ? (
                <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/50 p-3.5 text-xs leading-relaxed text-muted-foreground transition-colors hover:border-mining-700/30">
          <input
            type="checkbox"
            checked={consentimiento}
            onChange={(e) => setConsentimiento(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-input accent-mining-900"
          />
          <span>
            <span className="mb-0.5 flex items-center gap-1 font-semibold text-foreground">
              <ShieldCheck
                size={13}
                strokeWidth={1.75}
                aria-hidden="true"
                className="text-mining-700"
              />
              Consentimiento Ley 25.326
            </span>
            Acepto el tratamiento de mis datos personales para la gestión del
            legajo digital (Ley 25.326).
          </span>
        </label>

        <Button type="submit" size="lg" disabled={enviando} className="w-full">
          {enviando ? (
            <>
              <Loader2
                size={16}
                strokeWidth={1.75}
                className="animate-spin"
                aria-hidden="true"
              />
              Creando cuenta…
            </>
          ) : (
            <>
              <UserPlus size={16} strokeWidth={1.75} aria-hidden="true" />
              Registrarme
            </>
          )}
        </Button>

        <p className="pt-1 text-center text-sm text-muted-foreground">
          ¿Ya tenés cuenta?{' '}
          <Link
            to="/login"
            className="font-semibold text-mining-800 hover:text-mining-950 hover:underline"
          >
            Iniciar sesión
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
