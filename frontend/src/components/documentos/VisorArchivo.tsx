import { useEffect, useState } from 'react';
import type { Documento } from '@/types';
import { apiFetchBlob } from '@/lib/apiClient';
import { Button } from '@/components/ui/button';

interface VisorArchivoProps {
  documento: Documento;
  onCerrar: () => void;
}

/**
 * Visor integrado: descarga el archivo con autenticación (blob URL) porque
 * los <img>/<iframe> no envían el header Authorization. Imágenes con <img>,
 * PDF con <iframe>.
 */
export function VisorArchivo({ documento, onCerrar }: VisorArchivoProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const esImagen = /\.(jpe?g|png)$/i.test(documento.nombreArchivo);

  useEffect(() => {
    let cancelado = false;
    let objectUrl: string | null = null;

    void (async () => {
      try {
        const blob = await apiFetchBlob(
          `/api/documentos/${documento.idDocumento}/archivo`
        );
        if (cancelado) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch (e) {
        if (!cancelado) {
          setError(
            e instanceof Error ? e.message : 'No se pudo abrir el archivo'
          );
        }
      }
    })();

    return () => {
      cancelado = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [documento.idDocumento]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3"
      role="dialog"
      aria-modal="true"
      aria-label={`Visor de ${documento.tipoNombre}`}
    >
      <div className="flex max-h-full w-full max-w-2xl flex-col rounded-lg bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="truncate text-sm font-semibold">
            {documento.tipoNombre} · {documento.nombreArchivo}
          </h2>
          <Button variant="outline" size="sm" onClick={onCerrar}>
            Cerrar
          </Button>
        </div>
        <div className="mt-3 flex min-h-40 flex-1 items-center justify-center overflow-auto rounded-md bg-slate-100">
          {error ? (
            <p role="alert" className="p-4 text-center text-sm text-red-600">
              No se pudo abrir el archivo. {error}
            </p>
          ) : url === null ? (
            <p className="p-4 text-center text-sm text-slate-500">Cargando…</p>
          ) : esImagen ? (
            <img src={url} alt={documento.nombreArchivo} className="mx-auto max-w-full" />
          ) : (
            <iframe
              src={url}
              title={documento.nombreArchivo}
              className="h-[70vh] w-full"
            />
          )}
        </div>
      </div>
    </div>
  );
}
