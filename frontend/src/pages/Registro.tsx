import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function Registro() {
  const { registrar, error } = useAuth();
  const navigate = useNavigate();
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [dni, setDni] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [especialidad, setEspecialidad] = useState('');
  const [contrasena, setContrasena] = useState('');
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
    <div className="flex min-h-screen items-center justify-center bg-[#0f2e5a] px-4 py-8">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-xl text-[#0f2e5a]">
            Crear cuenta
          </CardTitle>
          <p className="text-center text-sm text-slate-500">
            Completá tus datos para acceder a tu legajo
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {(errorLocal || error) && (
              <div
                role="alert"
                className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {errorLocal ?? error}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="nombre" className="text-sm font-medium">
                Nombre completo
              </label>
              <Input
                id="nombre"
                value={nombreCompleto}
                onChange={(e) => setNombreCompleto(e.target.value)}
                placeholder="Juan Pérez"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="dni" className="text-sm font-medium">
                  DNI
                </label>
                <Input
                  id="dni"
                  inputMode="numeric"
                  value={dni}
                  onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
                  placeholder="30123456"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="telefono" className="text-sm font-medium">
                  Teléfono
                </label>
                <Input
                  id="telefono"
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="264 123456"
                />
              </div>
            </div>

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

            <div className="flex flex-col gap-1.5">
              <label htmlFor="especialidad" className="text-sm font-medium">
                Especialidad (opcional)
              </label>
              <Input
                id="especialidad"
                value={especialidad}
                onChange={(e) => setEspecialidad(e.target.value)}
                placeholder="Chofer de camión"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="contrasena" className="text-sm font-medium">
                Contraseña
              </label>
              <Input
                id="contrasena"
                type="password"
                autoComplete="new-password"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                placeholder="Mínimo 8 caracteres"
              />
            </div>

            <label className="flex items-start gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={consentimiento}
                onChange={(e) => setConsentimiento(e.target.checked)}
                className="mt-0.5"
              />
              Acepto el tratamiento de mis datos personales para la gestión del
              legajo digital (Ley 25.326)
            </label>

            <Button type="submit" disabled={enviando} className="bg-[#0f2e5a]">
              {enviando ? 'Creando cuenta…' : 'Registrarme'}
            </Button>

            <p className="text-center text-sm text-slate-500">
              ¿Ya tenés cuenta?{' '}
              <Link to="/login" className="text-blue-700 hover:underline">
                Iniciar sesión
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
