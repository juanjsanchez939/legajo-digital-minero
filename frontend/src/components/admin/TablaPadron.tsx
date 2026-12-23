import { Link } from 'react-router-dom';
import { ChevronRight, Users } from 'lucide-react';
import type { EstadoVerificado, TrabajadorPadron } from '@/types';
import { MarcaSemaforo } from './MarcaSemaforo';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

function iniciales(nombre: string): string {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0] ?? '')
    .join('')
    .toUpperCase();
}

const BORDE_HOVER_SEMAFORO: Record<EstadoVerificado, string> = {
  VERDE: 'hover:border-l-signal-green',
  AMARILLO: 'hover:border-l-signal-amber',
  ROJO: 'hover:border-l-signal-red',
};

interface TablaPadronProps {
  items: TrabajadorPadron[];
}

export function TablaPadron({ items }: TablaPadronProps) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No hay trabajadores con esos filtros."
        description="Probá limpiar la búsqueda o seleccionar otro filtro del padrón."
      />
    );
  }

  return (
    <Table className="min-w-[820px]">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Trabajador</TableHead>
          <TableHead>DNI</TableHead>
          <TableHead>Especialidad</TableHead>
          <TableHead>Semáforo</TableHead>
          <TableHead>Salud documental</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead className="text-right">Acción</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((trabajador) => {
          const { vigentes, pendientes, vencidos } = trabajador.contadores;
          const totalDocs = Math.max(1, vigentes + pendientes + vencidos);
          const pctV = (vigentes / totalDocs) * 100;
          const pctP = (pendientes / totalDocs) * 100;
          const pctR = (vencidos / totalDocs) * 100;

          return (
            <TableRow
              key={trabajador.idUsuario}
              data-testid="fila-padron"
              className={cn(
                'group border-l-3 border-l-transparent transition-all duration-150',
                BORDE_HOVER_SEMAFORO[trabajador.semaforo]
              )}
            >
              <TableCell>
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-copper-400/30 bg-mining-950 font-display text-xs font-bold text-copper-400">
                    {iniciales(trabajador.nombreCompleto)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {trabajador.nombreCompleto}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {trabajador.email}
                    </p>
                  </div>
                </div>
              </TableCell>
              <TableCell className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
                {trabajador.dni}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {trabajador.especialidad ?? '—'}
              </TableCell>
              <TableCell>
                <MarcaSemaforo semaforo={trabajador.semaforo} />
              </TableCell>
              <TableCell>
                <div className="flex w-36 flex-col gap-1.5">
                  <div
                    className="flex h-1.5 w-full overflow-hidden rounded-sm bg-mining-100"
                    aria-hidden="true"
                  >
                    {pctV > 0 && (
                      <div
                        style={{ width: `${pctV}%` }}
                        className="h-full bg-signal-green"
                      />
                    )}
                    {pctP > 0 && (
                      <div
                        style={{ width: `${pctP}%` }}
                        className="h-full bg-signal-amber"
                      />
                    )}
                    {pctR > 0 && (
                      <div
                        style={{ width: `${pctR}%` }}
                        className="h-full bg-signal-red"
                      />
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    <span className="font-semibold text-signal-green">
                      {vigentes}
                    </span>{' '}
                    /{' '}
                    <span className="font-semibold text-signal-amber">
                      {pendientes}
                    </span>{' '}
                    /{' '}
                    <span className="font-semibold text-signal-red">
                      {vencidos}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <StatusBadge
                  status={trabajador.activo ? 'ACTIVO' : 'INACTIVO'}
                  label={trabajador.activo ? 'Activo' : 'Baja'}
                  size="sm"
                />
              </TableCell>
              <TableCell className="text-right">
                <Link
                  to={`/admin/trabajadores/${trabajador.idUsuario}`}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-mining-800 transition-colors hover:bg-mining-50 hover:text-mining-950"
                >
                  <span>Ver legajo</span>
                  <ChevronRight
                    size={14}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="transition-transform duration-150 group-hover:translate-x-0.5"
                  />
                </Link>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
