import { useCallback, useEffect, useState } from 'react';
import { apiFetch, OfflineError } from '@/lib/apiClient';
import { obtenerSnapshot, guardarSnapshot } from '@/lib/offlineDb';
import { calcularEstadoOffline, validarFechaDispositivo } from '@/lib/semaforo';
import { useOffline } from '@/contexts/OfflineContext';
import type { DashboardResponse, Documento, TipoDocumento } from '@/types';

export interface DatosCargaDocumento {
  idTipoDocumento: number;
  archivo: File;
  tieneVencimiento?: boolean;
  fechaVencimiento?: string; // YYYY-MM-DD
  descripcion?: string;
}

export interface DatosRenovacion {
  archivo?: File;
  tieneVencimiento?: boolean;
  fechaVencimiento?: string; // YYYY-MM-DD
  descripcion?: string;
}

interface UseDocumentosResult {
  documentos: Documento[];
  tiposDocumento: TipoDocumento[];
  loading: boolean;
  error: string | null;
  cargarDocumento: (datos: DatosCargaDocumento) => Promise<boolean>;
  renovarDocumento: (idDocumento: number, datos: DatosRenovacion) => Promise<boolean>;
  eliminarDocumento: (idDocumento: number) => Promise<boolean>;
  refetch: () => Promise<void>;
}

const FORMATOS_PERMITIDOS = ['image/jpeg', 'image/png', 'application/pdf'];
const MAX_BYTES = 5 * 1024 * 1024;

export function validarArchivo(archivo: File): string | null {
  if (!FORMATOS_PERMITIDOS.includes(archivo.type)) {
    return 'Formato no permitido. Usá JPG, PNG o PDF.';
  }
  if (archivo.size > MAX_BYTES) {
    return 'El archivo supera el límite de 5 MB.';
  }
  return null;
}

export function useDocumentos(): UseDocumentosResult {
  const { isOffline } = useOffline();
  const [documentos, setDocumentos] = useState<Documento[]>([]);
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarDesdeSnapshot = useCallback(async (): Promise<void> => {
    const snapshot = await obtenerSnapshot();
    if (!snapshot) {
      setError('No hay datos guardados para ver sin conexión');
      return;
    }

    const validacion = validarFechaDispositivo(snapshot.ultimaSyncServidor);
    if (!validacion.valido) {
      setDocumentos([]);
      setError(validacion.error ?? 'La fecha del dispositivo no es válida');
      return;
    }

    setDocumentos(
      snapshot.documentos.map((documento) => ({
        ...documento,
        estado: calcularEstadoOffline(documento, snapshot.tiposDocumento),
      }))
    );
    setTiposDocumento(snapshot.tiposDocumento);
    setError(null);
  }, []);

  const refetch = useCallback(async () => {
    setLoading(true);

    if (isOffline) {
      try {
        await cargarDesdeSnapshot();
      } catch {
        setError('No se pudieron leer los datos guardados');
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const [dash, tipos] = await Promise.all([
        apiFetch<DashboardResponse>('/api/usuarios/mi-dashboard'),
        apiFetch<TipoDocumento[]>('/api/tipos-documento'),
      ]);
      setDocumentos(dash.documentos);
      setTiposDocumento(tipos);
      setError(null);

      // Merge parcial: la creación completa del snapshot es tarea de useOfflineSync
      const existente = await obtenerSnapshot();
      if (existente) {
        await guardarSnapshot({
          ...existente,
          dashboard: dash,
          documentos: dash.documentos,
          tiposDocumento: tipos,
          ultimaSyncServidor: dash.fechaSincronizacionUtc,
        });
      }
    } catch (e) {
      if (e instanceof OfflineError) {
        await cargarDesdeSnapshot();
      } else {
        setError(e instanceof Error ? e.message : 'Error al cargar los documentos');
      }
    } finally {
      setLoading(false);
    }
  }, [isOffline, cargarDesdeSnapshot]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const mutar = useCallback(
    async (operacion: () => Promise<void>, mensajeOffline: string) => {
      setError(null);
      if (isOffline) {
        setError(mensajeOffline);
        return false;
      }
      try {
        await operacion();
        await refetch();
        return true;
      } catch (e) {
        if (e instanceof OfflineError) {
          setError('Sin conexión a internet');
        } else {
          setError(e instanceof Error ? e.message : 'Error en la operación');
        }
        return false;
      }
    },
    [isOffline, refetch]
  );

  const cargarDocumento = useCallback(
    async (datos: DatosCargaDocumento) => {
      const problema = validarArchivo(datos.archivo);
      if (problema) {
        setError(problema);
        return false;
      }

      const form = new FormData();
      form.append('idTipoDocumento', String(datos.idTipoDocumento));
      form.append('tieneVencimiento', String(datos.tieneVencimiento ?? true));
      if (datos.fechaVencimiento) {
        form.append('fechaVencimiento', datos.fechaVencimiento);
      }
      if (datos.descripcion) {
        form.append('descripcion', datos.descripcion);
      }
      form.append('archivo', datos.archivo);

      return mutar(async () => {
        await apiFetch<Documento>('/api/documentos/cargar', {
          method: 'POST',
          body: form,
        });
      }, 'No podés cargar documentos sin conexión');
    },
    [mutar]
  );

  const renovarDocumento = useCallback(
    async (idDocumento: number, datos: DatosRenovacion) => {
      if (datos.archivo) {
        const problema = validarArchivo(datos.archivo);
        if (problema) {
          setError(problema);
          return false;
        }
      }

      const form = new FormData();
      if (datos.archivo) {
        form.append('archivo', datos.archivo);
      }
      if (datos.tieneVencimiento !== undefined) {
        form.append('tieneVencimiento', String(datos.tieneVencimiento));
      }
      if (datos.fechaVencimiento) {
        form.append('fechaVencimiento', datos.fechaVencimiento);
      }
      if (datos.descripcion) {
        form.append('descripcion', datos.descripcion);
      }

      return mutar(async () => {
        await apiFetch<Documento>(`/api/documentos/${idDocumento}`, {
          method: 'PUT',
          body: form,
        });
      }, 'No podés renovar documentos sin conexión');
    },
    [mutar]
  );

  const eliminarDocumento = useCallback(
    async (idDocumento: number) =>
      mutar(async () => {
        await apiFetch<void>(`/api/documentos/${idDocumento}`, {
          method: 'DELETE',
        });
      }, 'No podés eliminar documentos sin conexión'),
    [mutar]
  );

  return {
    documentos,
    tiposDocumento,
    loading,
    error,
    cargarDocumento,
    renovarDocumento,
    eliminarDocumento,
    refetch,
  };
}
