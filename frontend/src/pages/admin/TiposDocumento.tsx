import { useState } from 'react';
import { useTiposAdmin } from '@/hooks/useTiposAdmin';
import { apiFetch } from '@/lib/apiClient';
import { ModalTipoDocumento } from '@/components/admin/ModalTipoDocumento';
import type { DatosTipoDocumento } from '@/components/admin/ModalTipoDocumento';
import type { TipoDocumentoAdmin } from '@/types';

const CLASE_BOTON =
  'rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100';

export default function TiposDocumento() {
  const { tipos, loading, error, refetch } = useTiposAdmin();
  const [modalAbierto, setModalAbierto] = useState(false);
  const [tipoEditando, setTipoEditando] = useState<TipoDocumentoAdmin | undefined>(
    undefined
  );
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  function abrirNuevo() {
    setTipoEditando(undefined);
    setModalAbierto(true);
  }

  function abrirEditar(tipo: TipoDocumentoAdmin) {
    setTipoEditando(tipo);
    setModalAbierto(true);
  }

  async function guardarTipo(datos: DatosTipoDocumento): Promise<boolean> {
    setErrorAccion(null);
    try {
      const body = {
        nombre: datos.nombre,
        descripcion: datos.descripcion || null,
        obligatorio: datos.obligatorio,
        diasAviso: datos.diasAviso,
      };
      if (!tipoEditando) {
        await apiFetch('/api/admin/tipos-documento', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch(`/api/admin/tipos-documento/${tipoEditando.idTipoDocumento}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
        if (datos.activo !== tipoEditando.activo) {
          await apiFetch(
            `/api/admin/tipos-documento/${tipoEditando.idTipoDocumento}/activo`,
            {
              method: 'PATCH',
              body: JSON.stringify({ activo: datos.activo }),
            }
          );
        }
      }
      await refetch();
      return true;
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'Error al guardar el tipo');
      return false;
    }
  }

  async function alternarActivo(tipo: TipoDocumentoAdmin) {
    setErrorAccion(null);
    try {
      await apiFetch(`/api/admin/tipos-documento/${tipo.idTipoDocumento}/activo`, {
        method: 'PATCH',
        body: JSON.stringify({ activo: !tipo.activo }),
      });
      await refetch();
    } catch (e) {
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al cambiar el estado del tipo'
      );
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-[#0f2e5a]">Tipos de documento</h1>
        <button
          type="button"
          onClick={abrirNuevo}
          className="rounded-md bg-[#0f2e5a] px-3 py-2 text-xs font-medium text-white hover:bg-[#164082]"
        >
          Nuevo tipo
        </button>
      </div>

      {(errorAccion ?? error) && (
        <div role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {errorAccion ?? error}
        </div>
      )}

      {loading && tipos.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500">Cargando…</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow">
          <table data-testid="tabla-tipos" className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-3 py-2">Nombre</th>
                <th className="px-3 py-2">Descripción</th>
                <th className="px-3 py-2">Obligatorio</th>
                <th className="px-3 py-2">Días de aviso</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {tipos.map((tipo) => (
                <tr
                  key={tipo.idTipoDocumento}
                  data-testid="fila-tipo"
                  className="border-b border-slate-100 last:border-0"
                >
                  <td className="px-3 py-2 font-medium">{tipo.nombre}</td>
                  <td className="px-3 py-2 text-slate-500">{tipo.descripcion ?? '—'}</td>
                  <td className="px-3 py-2">{tipo.obligatorio ? 'Sí' : 'No'}</td>
                  <td className="px-3 py-2">{tipo.diasAviso}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        tipo.activo
                          ? 'bg-green-100 text-green-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {tipo.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        className={CLASE_BOTON}
                        onClick={() => abrirEditar(tipo)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className={CLASE_BOTON}
                        onClick={() => void alternarActivo(tipo)}
                      >
                        {tipo.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalAbierto && (
        <ModalTipoDocumento
          tipo={tipoEditando}
          onCerrar={() => setModalAbierto(false)}
          onGuardar={guardarTipo}
        />
      )}
    </div>
  );
}
