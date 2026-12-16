import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Printer,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { usePadron } from '@/hooks/usePadron';
import { apiFetch, apiFetchBlob } from '@/lib/apiClient';
import { padronQueryString } from '@/lib/adminQueries';
import type { PadronParams } from '@/lib/adminQueries';
import { descargarBlob } from '@/lib/descargas';
import { cn, formatearFechaHora } from '@/lib/utils';
import { TarjetasPadron } from '@/components/admin/TarjetasPadron';
import { TablaPadron } from '@/components/admin/TablaPadron';
import {
  ModalNuevoTrabajador,
  type DatosNuevoTrabajador,
  type ResultadoNuevoTrabajador,
} from '@/components/admin/ModalNuevoTrabajador';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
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
  const [modalNuevoAbierto, setModalNuevoAbierto] = useState(false);
  const [preparandoImpresion, setPreparandoImpresion] = useState(false);
  const [nominaImpresion, setNominaImpresion] = useState<{
    items: TrabajadorPadron[];
    generadaIso: string;
  } | null>(null);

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

  const { data, loading, error, refetch } = usePadron(filtros);

  async function crearTrabajador(
    datos: DatosNuevoTrabajador
  ): Promise<ResultadoNuevoTrabajador | null> {
    setErrorAccion(null);
    try {
      const creado = await apiFetch<ResultadoNuevoTrabajador>(
        '/api/admin/trabajadores',
        {
          method: 'POST',
          body: JSON.stringify(datos),
        }
      );
      await refetch();
      return creado;
    } catch (e) {
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al dar de alta el trabajador'
      );
      return null;
    }
  }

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
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al exportar el CSV'
      );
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
        if (
          todos.length >= respuesta.totalItems ||
          respuesta.items.length === 0
        ) {
          break;
        }
      }
      setNominaImpresion({
        items: todos,
        generadaIso: new Date().toISOString(),
      });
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
      <div className="flex flex-col gap-5 print:hidden">
        <PageHeader
          icon={Users}
          title="Panel de RRHH"
          subtitle="Padrón de trabajadores"
          actions={
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => setModalNuevoAbierto(true)}
              >
                <UserPlus size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Nuevo trabajador</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void exportarCsv()}
              >
                <Download size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Exportar nómina CSV</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={preparandoImpresion}
                onClick={() => void imprimirNomina()}
              >
                {preparandoImpresion ? (
                  <Loader2
                    size={15}
                    strokeWidth={1.75}
                    className="animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Printer size={15} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>
                  {preparandoImpresion
                    ? 'Preparando nómina…'
                    : 'Imprimir / Exportar PDF'}
                </span>
              </Button>
            </>
          }
        />

        {data ? (
          <TarjetasPadron
            metricas={data.metricas}
            filtroActivo={filtroRapido}
            onSeleccionarFiltro={(f) => elegirFiltro(f)}
          />
        ) : (
          loading && (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[410px_1fr]">
              <Skeleton className="h-44 rounded-2xl" />
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-20 rounded-2xl" />
                <Skeleton className="h-20 rounded-2xl" />
                <Skeleton className="h-20 rounded-2xl" />
                <Skeleton className="h-20 rounded-2xl" />
              </div>
            </div>
          )
        )}

        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs xl:flex-row xl:items-center">
          <div className="relative flex-1">
            <label htmlFor="buscar-padron" className="sr-only">
              Buscar
            </label>
            <Search
              size={16}
              strokeWidth={1.75}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="buscar-padron"
              type="search"
              placeholder="Buscar por DNI, nombre o especialidad…"
              value={busquedaInput}
              onChange={(e) => setBusquedaInput(e.target.value)}
              className="bg-background pl-9"
            />
          </div>

          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filtros rápidos del padrón"
          >
            {FILTROS.map((filtro) => (
              <button
                key={filtro.id}
                type="button"
                onClick={() => elegirFiltro(filtro.id)}
                aria-pressed={filtroRapido === filtro.id}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]',
                  filtroRapido === filtro.id
                    ? 'border-mining-900 bg-mining-900 text-white shadow-2xs'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                {filtro.etiqueta}
              </button>
            ))}
          </div>
        </div>

        {mensajeError && (
          <AlertBanner variant="error">{mensajeError}</AlertBanner>
        )}

        {loading && !data ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : (
          <>
            <TablaPadron items={data?.items ?? []} />
            {data && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-xs text-muted-foreground shadow-2xs">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Anterior</span>
                </Button>
                <span className="font-medium tabular-nums">
                  Página {page} de {totalPaginas} ({totalItems} trabajadores)
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPaginas}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>Siguiente</span>
                  <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {nominaImpresion && (
        <section data-testid="nomina-impresion" className="hidden print:block">
          <h1 className="text-xl font-bold">Nómina de trabajadores</h1>
          <p className="text-xs text-slate-500">
            Generada: {formatearFechaHora(nominaImpresion.generadaIso)} ·
            Filtro: {etiquetaFiltro}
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
              {nominaImpresion.items.map((trabajador) => (
                <tr
                  key={trabajador.idUsuario}
                  className="border-b border-slate-200"
                >
                  <td className="py-1 pr-2">{trabajador.nombreCompleto}</td>
                  <td className="py-1 pr-2">{trabajador.dni}</td>
                  <td className="py-1 pr-2">{trabajador.especialidad ?? '—'}</td>
                  <td className="py-1 pr-2">{trabajador.semaforo}</td>
                  <td className="py-1 pr-2">{trabajador.contadores.vigentes}</td>
                  <td className="py-1 pr-2">
                    {trabajador.contadores.pendientes}
                  </td>
                  <td className="py-1 pr-2">{trabajador.contadores.vencidos}</td>
                  <td className="py-1">
                    {trabajador.activo ? 'Activo' : 'Baja'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {modalNuevoAbierto && (
        <ModalNuevoTrabajador
          onCerrar={() => setModalNuevoAbierto(false)}
          onCrear={crearTrabajador}
        />
      )}
    </div>
  );
}
