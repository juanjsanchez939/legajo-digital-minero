import type { Documento } from '@/types';
import { Button } from '@/components/ui/button';

interface VisorArchivoProps {
  documento: Documento;
  onCerrar: () => void;
}

/** Visor integrado: imágenes con <img>, PDF con <iframe>. */
export function VisorArchivo({ documento, onCerrar }: VisorArchivoProps) {
  const url = `/api/documentos/${documento.idDocumento}/archivo`;
  const esImagen = /\.(jpe?g|png)$/i.test(documento.nombreArchivo);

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
        <div className="mt-3 flex-1 overflow-auto rounded-md bg-slate-100">
          {esImagen ? (
            <img
              src={url}
              alt={documento.nombreArchivo}
              className="mx-auto max-w-full"
            />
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
