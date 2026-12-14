import { useState } from 'react';
import { useBackups } from '@/hooks/useBackups';
import { apiFetch } from '@/lib/apiClient';
import { formatearFechaHora } from '@/lib/utils';

export default function Backups() {
  const { backups, loading, error, refetch } = useBackups();
  const [ejecutando, setEjecutando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  async function ejecutarRespaldo() {
    setErrorAccion(null);
    setEjecutando(true);
    try {
      await apiFetch('/api/admin/backups/ejecutar', { method: 'POST' });
      await refetch();
    } catch (e) {
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al ejecutar el respaldo'
      );
    } finally {
      setEjecutando(false);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-[#0f2e5a]">Backups y auditoría</h1>
        <button
          type="button"
          disabled={ejecutando}
          onClick={() => void ejecutarRespaldo()}
          className="rounded-md bg-[#0f2e5a] px-3 py-2 text-xs font-medium text-white hover:bg-[#164082] disabled:opacity-50"
        >
          {ejecutando ? 'Ejecutando…' : 'Ejecutar respaldo manual'}
        </button>
      </div>

      {(errorAccion ?? error) && (
        <div role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorAccion ?? error}
        </div>
      )}

      {loading && backups.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">Cargando…</p>
      ) : backups.length === 0 ? (
        <p className="mt-4 rounded-lg bg-white p-6 text-center text-sm text-slate-500 shadow">
          No hay respaldos registrados.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow">
          <table data-testid="tabla-backups" className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-3 py-2">Fecha</th>
                <th className="px-3 py-2">Tamaño</th>
                <th className="px-3 py-2">Tipo</th>
                <th className="px-3 py-2">Resultado</th>
                <th className="px-3 py-2">Archivo</th>
              </tr>
            </thead>
            <tbody>
              {backups.map((respaldo) => (
                <tr
                  key={respaldo.idBackup}
                  data-testid="fila-backup"
                  className="border-b border-slate-100 last:border-0"
                >
                  <td className="px-3 py-2 text-xs">
                    {formatearFechaHora(respaldo.fechaBackup)}
                  </td>
                  <td className="px-3 py-2">{respaldo.tamanoMb} MB</td>
                  <td className="px-3 py-2 text-xs">{respaldo.tipoBackup}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        respaldo.exitoso
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {respaldo.exitoso ? 'Exitoso' : 'Fallido'}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {respaldo.nombreArchivo}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
