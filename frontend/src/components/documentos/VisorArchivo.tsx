import { useEffect, useState } from 'react';
import { Download, FileText, Image as ImageIcon, X } from 'lucide-react';
import type { Documento } from '@/types';
import { apiFetchBlob } from '@/lib/apiClient';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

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
  useEscapeClose(onCerrar);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-mining-950/60 p-3 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Visor de ${documento.tipoNombre}`}
    >
      <div className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl animate-fade-up">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-slate-50 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {esImagen ? (
              <ImageIcon
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-mining-800"
              />
            ) : (
              <FileText
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
                className="shrink-0 text-mining-800"
              />
            )}
            <h2 className="truncate text-sm font-semibold text-foreground">
              {documento.tipoNombre} · {documento.nombreArchivo}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {url && (
              <a
                href={url}
                download={documento.nombreArchivo}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Download size={14} strokeWidth={1.75} aria-hidden="true" />
                <span className="hidden sm:inline">Descargar</span>
              </a>
            )}
            <Button variant="outline" size="sm" onClick={onCerrar}>
              <X size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Cerrar</span>
            </Button>
          </div>
        </div>

        <div className="flex min-h-48 flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {error ? (
            <AlertBanner variant="error" className="w-full max-w-md">
              No se pudo abrir el archivo. {error}
            </AlertBanner>
          ) : url === null ? (
            <div className="flex w-full flex-col items-center gap-3 py-8">
              <Skeleton className="h-48 w-full max-w-sm rounded-xl" />
              <p className="text-xs text-muted-foreground">Cargando archivo…</p>
            </div>
          ) : esImagen ? (
            <img
              src={url}
              alt={documento.nombreArchivo}
              className="mx-auto max-h-[70vh] max-w-full rounded-lg shadow-sm"
            />
          ) : (
            <iframe
              src={url}
              title={documento.nombreArchivo}
              className="h-[70vh] w-full rounded-lg border border-border bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}
