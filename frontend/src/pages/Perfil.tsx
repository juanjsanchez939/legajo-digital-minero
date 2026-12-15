import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Loader2, Lock, LogOut, Save, User } from 'lucide-react';
import { apiFetch, OfflineError } from '@/lib/apiClient';
import { obtenerSnapshot } from '@/lib/offlineDb';
import { useAuth } from '@/contexts/AuthContext';
import { validarArchivo } from '@/hooks/useDocumentos';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import type { PerfilUsuario } from '@/types';

export default function Perfil() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [cargando, setCargando] = useState(true);
  const [soloLectura, setSoloLectura] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);

  const [nombreCompleto, setNombreCompleto] = useState('');
  const [telefono, setTelefono] = useState('');
  const [especialidad, setEspecialidad] = useState('');
  const [recibirAlertasEmail, setRecibirAlertasEmail] = useState(true);
  const [foto, setFoto] = useState<File | null>(null);
  const [guardando, setGuardando] = useState(false);

  const [contrasenaActual, setContrasenaActual] = useState('');
  const [nuevaContrasena, setNuevaContrasena] = useState('');
  const [confirmarContrasena, setConfirmarContrasena] = useState('');
  const [errorPass, setErrorPass] = useState<string | null>(null);
  const [exitoPass, setExitoPass] = useState<string | null>(null);
  const [cambiandoPass, setCambiandoPass] = useState(false);

  useEffect(() => {
    let cancelado = false;

    const aplicarPerfil = (data: PerfilUsuario) => {
      setPerfil(data);
      setNombreCompleto(data.nombreCompleto);
      setTelefono(data.telefono);
      setEspecialidad(data.especialidad ?? '');
      setRecibirAlertasEmail(data.recibirAlertasEmail);
    };

    void (async () => {
      try {
        const data = await apiFetch<PerfilUsuario>('/api/usuarios/mi-perfil');
        if (!cancelado) aplicarPerfil(data);
      } catch (e) {
        if (cancelado) return;
        if (e instanceof OfflineError) {
          const snapshot = await obtenerSnapshot();
          if (cancelado) return;
          if (snapshot) {
            aplicarPerfil(snapshot.usuario);
            setSoloLectura(true);
          } else {
            setError('Sin conexión y sin datos guardados del perfil.');
          }
        } else {
          setError(
            e instanceof Error ? e.message : 'Error al cargar el perfil'
          );
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  async function guardarCambios(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setExito(null);
    setGuardando(true);
    try {
      const actualizado = await apiFetch<PerfilUsuario>(
        '/api/usuarios/mi-perfil',
        {
          method: 'PUT',
          body: JSON.stringify({
            nombreCompleto: nombreCompleto.trim(),
            telefono: telefono.trim(),
            especialidad: especialidad.trim() || null,
            recibirAlertasEmail,
          }),
        }
      );
      setPerfil(actualizado);

      if (foto) {
        const problema = validarArchivo(foto);
        if (problema) {
          setError(problema);
          return;
        }
        const form = new FormData();
        form.append('archivo', foto);
        await apiFetch<{ fotoPerfilUrl: string }>(
          '/api/usuarios/mi-perfil/foto',
          {
            method: 'POST',
            body: form,
          }
        );
        setFoto(null);
      }

      setExito('Perfil actualizado correctamente.');
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Error al guardar los cambios'
      );
    } finally {
      setGuardando(false);
    }
  }

  async function cambiarContrasena(event: FormEvent) {
    event.preventDefault();
    setErrorPass(null);
    setExitoPass(null);

    if (nuevaContrasena.length < 8) {
      setErrorPass('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (nuevaContrasena !== confirmarContrasena) {
      setErrorPass('La confirmación no coincide con la nueva contraseña.');
      return;
    }

    setCambiandoPass(true);
    try {
      await apiFetch<void>(
        '/api/usuarios/cambiar-contrasena',
        {
          method: 'POST',
          body: JSON.stringify({
            contrasenaActual,
            nuevaContrasena,
          }),
        },
        { reintentar401: false }
      );
      setContrasenaActual('');
      setNuevaContrasena('');
      setConfirmarContrasena('');
      setExitoPass('Contraseña cambiada correctamente.');
    } catch (e) {
      setErrorPass(
        e instanceof Error ? e.message : 'Error al cambiar la contraseña'
      );
    } finally {
      setCambiandoPass(false);
    }
  }

  async function cerrarSesion() {
    await logout();
    navigate('/login', { replace: true });
  }

  if (cargando) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-12 w-48 rounded-xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    );
  }

  if (!perfil) {
    return (
      <AlertBanner variant="error">
        {error ?? 'No se pudo cargar el perfil'}
      </AlertBanner>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={User}
        title="Mi perfil"
        subtitle="Datos personales, preferencias de alertas y seguridad de la cuenta."
      />

      {soloLectura && (
        <AlertBanner variant="warning">
          Modo solo lectura — sin conexión. Los datos se muestran desde el
          último snapshot y no se pueden modificar.
        </AlertBanner>
      )}

      {error && <AlertBanner variant="error">{error}</AlertBanner>}
      {exito && <AlertBanner variant="success">{exito}</AlertBanner>}

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle>Datos personales</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={guardarCambios}
            className="flex flex-col gap-4"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="nombre"
                className="text-sm font-medium text-foreground"
              >
                Nombre completo
              </label>
              <Input
                id="nombre"
                value={nombreCompleto}
                disabled={soloLectura}
                onChange={(e) => setNombreCompleto(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="dni"
                    className="text-sm font-medium text-foreground"
                  >
                    DNI
                  </label>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                    <Lock size={11} strokeWidth={1.75} aria-hidden="true" />
                    No editable
                  </span>
                </div>
                <Input
                  id="dni"
                  value={perfil.dni}
                  disabled
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="telefono"
                  className="text-sm font-medium text-foreground"
                >
                  Teléfono
                </label>
                <Input
                  id="telefono"
                  type="tel"
                  value={telefono}
                  disabled={soloLectura}
                  onChange={(e) => setTelefono(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="email"
                className="text-sm font-medium text-foreground"
              >
                Correo electrónico
              </label>
              <Input id="email" value={perfil.email} disabled />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="especialidad"
                className="text-sm font-medium text-foreground"
              >
                Especialidad
              </label>
              <Input
                id="especialidad"
                value={especialidad}
                disabled={soloLectura}
                onChange={(e) => setEspecialidad(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="foto"
                className="text-sm font-medium text-foreground"
              >
                Foto de perfil
              </label>
              <Input
                id="foto"
                type="file"
                accept=".jpg,.jpeg,.png"
                disabled={soloLectura}
                onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-muted-foreground">
                JPG o PNG · máx. 5 MB
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={recibirAlertasEmail}
                disabled={soloLectura}
                onChange={(e) => setRecibirAlertasEmail(e.target.checked)}
                className="size-4 cursor-pointer rounded accent-mining-900"
              />
              <span>Recibir alertas por correo electrónico</span>
            </label>

            <Button type="submit" size="lg" disabled={guardando || soloLectura}>
              {guardando ? (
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
                  <Save size={16} strokeWidth={1.75} aria-hidden="true" />
                  Guardar cambios
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="border-b border-border">
          <CardTitle className="flex items-center gap-2">
            <KeyRound
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-mining-800"
            />
            <span>Cambio de contraseña</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={cambiarContrasena}
            className="flex flex-col gap-4"
            noValidate
          >
            {errorPass && <AlertBanner variant="error">{errorPass}</AlertBanner>}
            {exitoPass && (
              <AlertBanner variant="success">{exitoPass}</AlertBanner>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="pass-actual"
                className="text-sm font-medium text-foreground"
              >
                Contraseña actual
              </label>
              <Input
                id="pass-actual"
                type="password"
                autoComplete="current-password"
                value={contrasenaActual}
                disabled={soloLectura}
                onChange={(e) => setContrasenaActual(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="pass-nueva"
                className="text-sm font-medium text-foreground"
              >
                Nueva contraseña
              </label>
              <Input
                id="pass-nueva"
                type="password"
                autoComplete="new-password"
                value={nuevaContrasena}
                disabled={soloLectura}
                onChange={(e) => setNuevaContrasena(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="pass-confirmar"
                className="text-sm font-medium text-foreground"
              >
                Confirmar nueva contraseña
              </label>
              <Input
                id="pass-confirmar"
                type="password"
                autoComplete="new-password"
                value={confirmarContrasena}
                disabled={soloLectura}
                onChange={(e) => setConfirmarContrasena(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              variant="outline"
              disabled={cambiandoPass || soloLectura}
            >
              {cambiandoPass ? 'Cambiando…' : 'Cambiar contraseña'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="border-signal-red-border text-signal-red hover:bg-signal-red-soft hover:text-signal-red"
        onClick={() => void cerrarSesion()}
      >
        <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
        <span>Cerrar sesión</span>
      </Button>
    </div>
  );
}
