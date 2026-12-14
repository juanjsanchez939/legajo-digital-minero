import { useEffect, useMemo, useState } from 'react';
import { usePadron } from '@/hooks/usePadron';
import { apiFetch, apiFetchBlob } from '@/lib/apiClient';
import { padronQueryString } from '@/lib/adminQueries';
import type { PadronParams } from '@/lib/adminQueries';
import { descargarBlob } from '@/lib/descargas';
import { formatearFechaHora } from '@/lib/utils';
import { TarjetasPadron } from '@/components/admin/TarjetasPadron';
import { TablaPadron } from '@/components/admin/TablaPadron';
import type { PadronResponse, TrabajadorPadron } from '@/types';

type FiltroRapido =
  | 'todos'
  | 'verde'
  | 'amarillo'
  | 'rojo'
  | 'pendientes'
  | 'inactivos';

const FILTROS: Array<{ id: FiltroRapido; etiqueta: string }> = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'verde', etiqueta: 'Verde' },
  { id: 'amarillo', etiqueta: 'Amarillo' },
  { id: 'rojo', etiqueta: 'Rojo' },
  { id: 'pendientes', etiqueta: 'Pendientes de revisión' },
  { id: 'inactivos', etiqueta: 'Inactivos' },
];

const PAGE_SIZE = 25;
const MAX_PAGINAS_IMPRESION = 50;

function paramsDeFiltro(
  filtro: FiltroRapido
): Pick<PadronParams, 'estadoSemaforo' | 'pendientesRevision' | 'activo'> {
  switch (filtro) {
    case 'verde':
      return { estadoSemaforo: 'VERDE' };
    case 'amarillo':
      return { estadoSemaforo: 'AMARILLO' };
    case 'rojo':
      return { estadoSemaforo: 'ROJO' };
    case 'pendientes':
      return { pendientesRevision: true };
    case 'inactivos':
      return { activo: false };
    default:
      return {};
  }
}

export default function PanelRrhh() {
  const [filtroRapido, setFiltroRapido] = useState<FiltroRapido>('todos');
  const [busquedaInput, setBusquedaInput] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [page, setPage] = useState(1);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [preparandoImpresion, setPreparandoImpresion] = useState(false);
  const [nominaImpresion, setNominaImpresion] = useState<TrabajadorPadron[] | null>(
    null
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setBusqueda(busquedaInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [busquedaInput]);

  const filtros = useMemo<PadronParams>(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      busqueda: busqueda || undefined,
      ...paramsDeFiltro(filtroRapido),
    }),
    [page, busqueda, filtroRapido]
  );

  const { data, loading, error } = usePadron(filtros);

  useEffect(() => {
    if (nominaImpresion) window.print();
  }, [nominaImpresion]);

  function elegirFiltro(filtro: FiltroRapido) {
    setFiltroRapido(filtro);
    setPage(1);
  }

  async function exportarCsv() {
    setErrorAccion(null);
    try {
      const qs = padronQueryString({
        busqueda: busqueda || undefined,
        ...paramsDeFiltro(filtroRapido),
      });
      const blob = await apiFetchBlob(
        `/api/admin/trabajadores/exportar-csv${qs ? `?${qs}` : ''}`
      );
      descargarBlob(blob, 'nomina.csv');
    } catch (e) {
      setErrorAccion(e instanceof Error ? e.message : 'Error al exportar el CSV');
    }
  }

  async function imprimirNomina() {
    setErrorAccion(null);
    setPreparandoImpresion(true);
    try {
      const todos: TrabajadorPadron[] = [];
      for (let pagina = 1; pagina <= MAX_PAGINAS_IMPRESION; pagina++) {
        const respuesta = await apiFetch<PadronResponse>(
          `/api/admin/trabajadores?${padronQueryString({
            ...filtros,
            page: pagina,
            pageSize: 100,
          })}`
        );
        todos.push(...respuesta.items);
        if (todos.length >= respuesta.totalItems || respuesta.items.length === 0) {
          break;
        }
      }
      setNominaImpresion(todos);
    } catch (e) {
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al preparar la nómina'
      );
    } finally {
      setPreparandoImpresion(false);
    }
  }

  const totalItems = data?.totalItems ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const mensajeError = errorAccion ?? error;
  const etiquetaFiltro =
    FILTROS.find((f) => f.id === filtroRapido)?.etiqueta ?? 'Todos';

  return (
    <div>
      <div className="print:hidden">
        <h1 className="text-xl font-bold text-[#0f2e5a]">Panel de RRHH</h1>
        <p className="text-sm text-slate-500">Padrón de trabajadores</p>

        {data && <TarjetasPadron metricas={data.metricas} />}

        <div className="mt-4 flex flex-col gap-3 rounded-lg bg-white p-4 shadow">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="flex flex-1 flex-col gap-1">
              <label htmlFor="buscar-padron" className="text-xs font-medium text-slate-500">
                Buscar
              </label>
              <input
                id="buscar-padron"
                type="search"
                placeholder="DNI, nombre o especialidad"
                value={busquedaInput}
                onChange={(e) => setBusquedaInput(e.target.value)}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2 md:self-end">
              <button
                type="button"
                onClick={() => void exportarCsv()}
                className="rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Exportar nómina CSV
              </button>
              <button
                type="button"
                disabled={preparandoImpresion}
                onClick={() => void imprimirNomina()}
                className="rounded-md bg-[#0f2e5a] px-3 py-2 text-xs font-medium text-white hover:bg-[#164082] disabled:opacity-50"
              >
                {preparandoImpresion ? 'Preparando nómina…' : 'Imprimir / Exportar PDF'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FILTROS.map((filtro) => (
              <button
                key={filtro.id}
                type="button"
                onClick={() => elegirFiltro(filtro.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  filtroRapido === filtro.id
                    ? 'bg-[#0f2e5a] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {filtro.etiqueta}
              </button>
            ))}
          </div>
        </div>

        {mensajeError && (
          <div
            role="alert"
            className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {mensajeError}
          </div>
        )}

        {loading && !data ? (
          <p className="p-6 text-center text-sm text-slate-500">Cargando…</p>
        ) : (
          <>
            <TablaPadron items={data?.items ?? []} />
            {data && (
              <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
                >
                  Anterior
                </button>
                <span>
                  Página {page} de {totalPaginas} ({totalItems} trabajadores)
                </span>
                <button
                  type="button"
                  disabled={page >= totalPaginas}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {nominaImpresion && (
        <section data-testid="nomina-impresion" className="hidden print:block">
          <h1 className="text-xl font-bold">Nómina de trabajadores</h1>
          <p className="text-xs text-slate-500">
            Generada: {formatearFechaHora(new Date().toISOString())} · Filtro:{' '}
            {etiquetaFiltro}
            {busqueda ? ` · Búsqueda: ${busqueda}` : ''}
          </p>
          <table className="mt-3 w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-400">
                <th className="py-1 pr-2">Nombre</th>
                <th className="py-1 pr-2">DNI</th>
                <th className="py-1 pr-2">Especialidad</th>
                <th className="py-1 pr-2">Semáforo</th>
                <th className="py-1 pr-2">Vigentes</th>
                <th className="py-1 pr-2">Pendientes</th>
                <th className="py-1 pr-2">Vencidos</th>
                <th className="py-1">Estado</th>
              </tr>
            </thead>
            <tbody>
              {nominaImpresion.map((trabajador) => (
                <tr key={trabajador.idUsuario} className="border-b border-slate-200">
                  <td className="py-1 pr-2">{trabajador.nombreCompleto}</td>
                  <td className="py-1 pr-2">{trabajador.dni}</td>
                  <td className="py-1 pr-2">{trabajador.especialidad ?? '—'}</td>
                  <td className="py-1 pr-2">{trabajador.semaforo}</td>
                  <td className="py-1 pr-2">{trabajador.contadores.vigentes}</td>
                  <td className="py-1 pr-2">{trabajador.contadores.pendientes}</td>
                  <td className="py-1 pr-2">{trabajador.contadores.vencidos}</td>
                  <td className="py-1">{trabajador.activo ? 'Activo' : 'Baja'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
