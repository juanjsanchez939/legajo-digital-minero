import type { VerificacionResponse } from '@/types';
import { HttpError } from '@/lib/apiClient';
import { formatearFecha, formatearFechaHora } from '@/lib/utils';

const ETIQUETA_SEMAFORO: Record<VerificacionResponse['semaforoGeneral'], string> = {
  VERDE: 'APTO',
  AMARILLO: 'ATENCIÓN',
  ROJO: 'NO APTO',
};

const CLASE_SEMAFORO: Record<VerificacionResponse['semaforoGeneral'], string> = {
  VERDE: 'bg-green-500 shadow-[0_0_50px_rgba(34,197,94,0.55)]',
  AMARILLO: 'bg-amber-400 shadow-[0_0_50px_rgba(251,191,36,0.55)]',
  ROJO: 'bg-red-600 shadow-[0_0_50px_rgba(220,38,38,0.55)]',
};

const CLASE_VIGENCIA: Record<string, string> = {
  VIGENTE: 'bg-green-100 text-green-700',
  PROXIMO: 'bg-amber-100 text-amber-700',
  VENCIDO: 'bg-red-100 text-red-700',
};

/** Convierte errores de la API de verificación en mensajes para la garita. */
export function mapearErrorVerificacion(error: unknown): string {
  if (error instanceof HttpError && error.status === 404) {
    return 'No se encontró la credencial solicitada.';
  }
  const mensaje = error instanceof Error ? error.message : 'Error inesperado';
  if (mensaje.includes('404')) {
    return 'No se encontró la credencial solicitada.';
  }
  if (mensaje.includes('Sin conexión')) {
    return mensaje;
  }
  return 'No se pudo verificar la credencial.';
}

/**
 * Solo se renderiza la foto si la URL es realmente servible (absoluta o /api/…).
 * El backend devuelve el nombre relativo del storage, que no es una URL.
 */
function fotoServible(foto: string | null | undefined): foto is string {
  if (!foto) return false;
  return (
    /^(https?:)?\/\//i.test(foto) ||
    foto.startsWith('/') ||
    foto.startsWith('data:') ||
    foto.startsWith('blob:')
  );
}

interface CredencialVerificacionProps {
  resultado: VerificacionResponse;
}

export function CredencialVerificacion({ resultado }: CredencialVerificacionProps) {
  const inactivo = !resultado.activo;
  const etiqueta = inactivo
    ? 'TRABAJADOR INACTIVO'
    : ETIQUETA_SEMAFORO[resultado.semaforoGeneral];
  const claseCirculo = inactivo
    ? CLASE_SEMAFORO.ROJO
    : CLASE_SEMAFORO[resultado.semaforoGeneral];

  return (
    <div className="rounded-xl bg-white p-5 shadow-lg" data-testid="credencial">
      <div className="flex items-center gap-4">
        {fotoServible(resultado.fotoPerfilUrl) ? (
          <img
            src={resultado.fotoPerfilUrl}
            alt={`Foto de ${resultado.nombreCompleto}`}
            className="h-16 w-16 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#0f2e5a] text-xl font-bold text-white">
            {resultado.nombreCompleto
              .split(' ')
              .slice(0, 2)
              .map((parte) => parte[0])
              .join('')}
          </div>
        )}
        <div>
          <h2 className="text-lg font-bold text-slate-800">
            {resultado.nombreCompleto}
          </h2>
          <p className="text-sm text-slate-500">DNI: {resultado.dniEnmascarado}</p>
          {resultado.especialidad && (
            <p className="text-sm text-slate-500">{resultado.especialidad}</p>
          )}
        </div>
      </div>

      <div
        className={`mx-auto mt-5 flex h-40 w-40 items-center justify-center rounded-full ${claseCirculo}`}
      >
        <span className="px-4 text-center text-sm font-black leading-tight text-white">
          {etiqueta}
        </span>
      </div>

      {resultado.motivo && (
        <p className="mt-3 text-center text-sm font-medium text-slate-600">
          {resultado.motivo}
        </p>
      )}

      <p className="mt-3 text-center text-xs text-slate-400">
        Consultado: {formatearFechaHora(resultado.fechaHoraConsultaUtc)}
      </p>

      <table className="mt-4 w-full text-left text-sm" data-testid="tabla-documentos">
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
            <th className="py-1.5">Documento</th>
            <th className="py-1.5">Vigencia</th>
            <th className="py-1.5">Revisión</th>
            <th className="py-1.5">Vencimiento</th>
          </tr>
        </thead>
        <tbody>
          {resultado.documentos.map((documento, indice) => (
            <tr key={`${documento.tipoNombre}-${indice}`} className="border-b border-slate-100">
              <td className="py-2 font-medium">{documento.tipoNombre}</td>
              <td className="py-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    CLASE_VIGENCIA[documento.estadoVigencia] ?? 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {documento.estadoVigencia}
                </span>
              </td>
              <td className="py-2 text-xs text-slate-500">{documento.estadoRevision}</td>
              <td className="py-2 text-xs text-slate-500">
                {documento.fechaVencimiento
                  ? formatearFecha(documento.fechaVencimiento)
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="mt-3 text-center text-xs text-slate-400">
        Verificación de garita — los archivos originales no se exponen.
      </p>
    </div>
  );
}
