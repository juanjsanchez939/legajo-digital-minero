import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch, OfflineError } from '@/lib/apiClient';
import { obtenerSnapshot } from '@/lib/offlineDb';
import { useAuth } from '@/contexts/AuthContext';
import { validarArchivo } from '@/hooks/useDocumentos';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
          setError(e instanceof Error ? e.message : 'Error al cargar el perfil');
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
      const actualizado = await apiFetch<PerfilUsuario>('/api/usuarios/mi-perfil', {
        method: 'PUT',
        body: JSON.stringify({
          nombreCompleto: nombreCompleto.trim(),
          telefono: telefono.trim(),
          especialidad: especialidad.trim() || null,
          recibirAlertasEmail,
        }),
      });
      setPerfil(actualizado);

      if (foto) {
        const problema = validarArchivo(foto);
        if (problema) {
          setError(problema);
          return;
        }
        const form = new FormData();
        form.append('archivo', foto);
        await apiFetch<{ fotoPerfilUrl: string }>('/api/usuarios/mi-perfil/foto', {
          method: 'POST',
          body: form,
        });
        setFoto(null);
      }

      setExito('Perfil actualizado correctamente.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al guardar los cambios');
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
      setErrorPass(e instanceof Error ? e.message : 'Error al cambiar la contraseña');
    } finally {
      setCambiandoPass(false);
    }
  }

  if (cargando) {
    return <p className="p-6 text-center text-sm text-slate-500">Cargando…</p>;
  }

  async function cerrarSesion() {
    await logout();
    navigate('/login', { replace: true });
  }

  if (!perfil) {
    return (
      <p role="alert" className="p-6 text-center text-sm text-red-600">
        {error ?? 'No se pudo cargar el perfil'}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-semibold text-[#0f2e5a]">Mi perfil</h2>

      {soloLectura && (
        <div
          role="status"
          className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-700"
        >
          Modo solo lectura — sin conexión. Los datos se muestran desde el
          último snapshot y no se pueden modificar.
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {exito && (
        <div role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
          {exito}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Datos personales
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={guardarCambios} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="nombre" className="text-sm font-medium">
                Nombre completo
              </label>
              <Input
                id="nombre"
                value={nombreCompleto}
                disabled={soloLectura}
                onChange={(e) => setNombreCompleto(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="dni" className="text-sm font-medium">
                  DNI
                </label>
                <Input id="dni" value={perfil.dni} disabled />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="telefono" className="text-sm font-medium">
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
              <label htmlFor="email" className="text-sm font-medium">
                Correo electrónico
              </label>
              <Input id="email" value={perfil.email} disabled />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="especialidad" className="text-sm font-medium">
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
              <label htmlFor="foto" className="text-sm font-medium">
                Foto de perfil
              </label>
              <Input
                id="foto"
                type="file"
                accept=".jpg,.jpeg,.png"
                disabled={soloLectura}
                onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
              />
              <p className="text-xs text-slate-400">JPG o PNG · máx. 5 MB</p>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={recibirAlertasEmail}
                disabled={soloLectura}
                onChange={(e) => setRecibirAlertasEmail(e.target.checked)}
              />
              Recibir alertas por correo electrónico
            </label>

            <Button type="submit" disabled={guardando || soloLectura} className="bg-[#0f2e5a]">
              {guardando ? 'Guardando…' : 'Guardar cambios'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Cambio de contraseña
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={cambiarContrasena} className="flex flex-col gap-4" noValidate>
            {errorPass && (
              <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {errorPass}
              </div>
            )}
            {exitoPass && (
              <div role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">
                {exitoPass}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="pass-actual" className="text-sm font-medium">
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
              <label htmlFor="pass-nueva" className="text-sm font-medium">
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
              <label htmlFor="pass-confirmar" className="text-sm font-medium">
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

            <Button type="submit" variant="outline" disabled={cambiandoPass || soloLectura}>
              {cambiandoPass ? 'Cambiando…' : 'Cambiar contraseña'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Button
        type="button"
        variant="outline"
        className="border-red-200 text-red-600 hover:bg-red-50"
        onClick={() => void cerrarSesion()}
      >
        Cerrar sesión
      </Button>
    </div>
  );
}
