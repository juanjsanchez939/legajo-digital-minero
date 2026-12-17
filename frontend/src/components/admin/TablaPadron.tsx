import { Link } from 'react-router-dom';
import { ChevronRight, Users } from 'lucide-react';
import type { TrabajadorPadron } from '@/types';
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

function iniciales(nombre: string): string {
  return nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0] ?? '')
    .join('')
    .toUpperCase();
}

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
    <Table className="min-w-[760px]">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Trabajador</TableHead>
          <TableHead>DNI</TableHead>
          <TableHead>Especialidad</TableHead>
          <TableHead>Semáforo</TableHead>
          <TableHead>Documentos (V / P / R)</TableHead>
          <TableHead>Estado</TableHead>
          <TableHead className="text-right">Acción</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((trabajador) => (
          <TableRow key={trabajador.idUsuario} data-testid="fila-padron">
            <TableCell>
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-mining-900 text-xs font-semibold text-white">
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
            <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
              <span className="font-semibold text-signal-green">
                {trabajador.contadores.vigentes}
              </span>{' '}
              /{' '}
              <span className="font-semibold text-signal-amber">
                {trabajador.contadores.pendientes}
              </span>{' '}
              /{' '}
              <span className="font-semibold text-signal-red">
                {trabajador.contadores.vencidos}
              </span>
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
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-mining-800 transition-colors hover:bg-mining-50 hover:text-mining-950"
              >
                <span>Ver legajo</span>
                <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
              </Link>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
