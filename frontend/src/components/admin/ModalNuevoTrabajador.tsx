import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  UserPlus,
  X,
} from 'lucide-react';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export interface DatosNuevoTrabajador {
  nombreCompleto: string;
  dni: string;
  email: string;
  telefono: string;
  especialidad?: string;
  contrasena?: string;
}

export interface ResultadoNuevoTrabajador {
  idUsuario: number;
  nombreCompleto: string;
  dni: string;
  email: string;
  rol: string;
  contrasenaInicial: string;
}

interface ModalNuevoTrabajadorProps {
  onCerrar: () => void;
  onCrear: (
    datos: DatosNuevoTrabajador
  ) => Promise<ResultadoNuevoTrabajador | null>;
}

export function ModalNuevoTrabajador({
  onCerrar,
  onCrear,
}: ModalNuevoTrabajadorProps) {
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [dni, setDni] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [especialidad, setEspecialidad] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [creado, setCreado] = useState<ResultadoNuevoTrabajador | null>(null);
  const [copiado, setCopiado] = useState(false);

  useEscapeClose(onCerrar, !guardando);

  function validar(): string | null {
    if (nombreCompleto.trim().length < 3 || nombreCompleto.trim().length > 100) {
      return 'El nombre debe tener entre 3 y 100 caracteres.';
    }
    if (!/^\d{7,8}$/.test(dni)) {
      return 'El DNI debe tener 7 u 8 dígitos.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'El correo electrónico no tiene un formato válido.';
    }
    if (!/^[0-9+\-\s()]{6,20}$/.test(telefono.trim())) {
      return 'El teléfono no tiene un formato válido.';
    }
    if (contrasena.length > 0 && contrasena.length < 8) {
      return 'La contraseña debe tener al menos 8 caracteres (o dejala vacía para generar una clave temporal).';
    }
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problema = validar();
    setErrorLocal(problema);
    if (problema) return;

    setGuardando(true);
    const res = await onCrear({
      nombreCompleto: nombreCompleto.trim(),
      dni,
      email: email.trim(),
      telefono: telefono.trim(),
      especialidad: especialidad.trim() || undefined,
      contrasena: contrasena.trim() || undefined,
    });
    setGuardando(false);
    if (res) {
      setCreado(res);
    }
  }

  async function copiarClave() {
    if (!creado) return;
    try {
      await navigator.clipboard.writeText(creado.contrasenaInicial);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Fallback silencioso si el navegador restringe clipboard
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-mining-950/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Alta de trabajador"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-card p-5 shadow-xl animate-fade-up sm:rounded-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-8 items-center justify-center rounded-lg bg-mining-50 text-mining-900"
              aria-hidden="true"
            >
              <UserPlus size={17} strokeWidth={1.75} />
            </div>
            <h2 className="text-base font-semibold text-foreground">
              {creado ? 'Trabajador dado de alta' : 'Nuevo trabajador'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {creado ? (
          <div className="mt-4 flex flex-col gap-4">
            <AlertBanner variant="success" title="Cuenta creada correctamente">
              Entregá estas credenciales iniciales al trabajador para que ingrese
              en el portal de empleados.
            </AlertBanner>

            <dl className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Nombre</dt>
                <dd className="font-semibold text-foreground">
                  {creado.nombreCompleto}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">DNI</dt>
                <dd className="font-mono font-medium text-foreground tabular-nums">
                  {creado.dni}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-muted-foreground">Correo</dt>
                <dd className="font-medium text-foreground">{creado.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                <dt className="text-muted-foreground">Contraseña inicial</dt>
                <dd className="flex items-center gap-2">
                  <code className="rounded-md bg-mining-50 px-2.5 py-1 font-mono text-sm font-bold text-mining-950">
                    {creado.contrasenaInicial}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    onClick={() => void copiarClave()}
                    aria-label="Copiar contraseña"
                  >
                    {copiado ? (
                      <Check
                        size={14}
                        strokeWidth={2}
                        className="text-signal-green"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy size={14} strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </Button>
                </dd>
              </div>
            </dl>

            <Button type="button" onClick={onCerrar} className="w-full">
              <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Listo</span>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3.5" noValidate>
            {errorLocal && <AlertBanner variant="error">{errorLocal}</AlertBanner>}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="nuevo-trab-nombre"
                className="text-sm font-medium text-foreground"
              >
                Nombre completo
              </label>
              <Input
                id="nuevo-trab-nombre"
                value={nombreCompleto}
                maxLength={100}
                onChange={(e) => setNombreCompleto(e.target.value)}
                placeholder="Juan Pérez"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="nuevo-trab-dni"
                  className="text-sm font-medium text-foreground"
                >
                  DNI
                </label>
                <Input
                  id="nuevo-trab-dni"
                  inputMode="numeric"
                  maxLength={8}
                  value={dni}
                  onChange={(e) => setDni(e.target.value.replace(/\D/g, ''))}
                  placeholder="30123456"
                  className="font-mono tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="nuevo-trab-telefono"
                  className="text-sm font-medium text-foreground"
                >
                  Teléfono
                </label>
                <Input
                  id="nuevo-trab-telefono"
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="264 1234567"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="nuevo-trab-email"
                className="text-sm font-medium text-foreground"
              >
                Correo electrónico
              </label>
              <Input
                id="nuevo-trab-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operario@minera.com.ar"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="nuevo-trab-especialidad"
                className="text-sm font-medium text-foreground"
              >
                Especialidad (opcional)
              </label>
              <Input
                id="nuevo-trab-especialidad"
                value={especialidad}
                maxLength={50}
                onChange={(e) => setEspecialidad(e.target.value)}
                placeholder="Operador de maquinaria, Chofer 4x4…"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="nuevo-trab-pass"
                className="text-sm font-medium text-foreground"
              >
                Contraseña inicial (opcional)
              </label>
              <Input
                id="nuevo-trab-pass"
                type="text"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                placeholder="Dejar vacía para generar automáticamente"
              />
              <p className="text-xs text-muted-foreground">
                Si la dejás vacía se genera una clave temporal segura.
              </p>
            </div>

            <div className="flex gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={onCerrar}
              >
                Cancelar
              </Button>
              <Button type="submit" className="flex-1" disabled={guardando}>
                {guardando ? (
                  <Loader2
                    size={15}
                    strokeWidth={1.75}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <UserPlus size={15} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{guardando ? 'Creando…' : 'Crear trabajador'}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
