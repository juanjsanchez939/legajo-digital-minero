import { useState } from 'react';
import {
  CheckCircle2,
  DatabaseBackup,
  HardDrive,
  Loader2,
  Play,
  XCircle,
} from 'lucide-react';
import { useBackups } from '@/hooks/useBackups';
import { apiFetch } from '@/lib/apiClient';
import { formatearFechaHora } from '@/lib/utils';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/components/ui/toast';

export default function Backups() {
  const { backups, loading, error, refetch } = useBackups();
  const { toast } = useToast();
  const [ejecutando, setEjecutando] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  async function ejecutarRespaldo() {
    setErrorAccion(null);
    setEjecutando(true);
    try {
      await apiFetch('/api/admin/backups/ejecutar', { method: 'POST' });
      await refetch();
      toast({
        title: 'Respaldo ejecutado',
        description: 'La copia de seguridad se generó correctamente.',
        variant: 'success',
      });
    } catch (e) {
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al ejecutar el respaldo'
      );
    } finally {
      setEjecutando(false);
    }
  }

  const exitosos = backups.filter((b) => b.exitoso).length;
  const fallidos = backups.length - exitosos;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={DatabaseBackup}
        title="Backups y auditoría"
        subtitle="Copias de seguridad de la base de datos y registro histórico de ejecución."
        actions={
          <Button
            type="button"
            variant="copper"
            size="sm"
            disabled={ejecutando}
            onClick={() => void ejecutarRespaldo()}
          >
            {ejecutando ? (
              <Loader2
                size={15}
                strokeWidth={1.75}
                className="animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Play size={15} strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>
              {ejecutando ? 'Ejecutando…' : 'Ejecutar respaldo manual'}
            </span>
          </Button>
        }
      />

      {(errorAccion ?? error) && (
        <AlertBanner variant="error">{errorAccion ?? error}</AlertBanner>
      )}

      {backups.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Total de respaldos
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-foreground tabular-nums">
                {backups.length}
              </p>
            </div>
            <div
              className="flex size-9 items-center justify-center rounded-md border border-copper-400/35 bg-copper-50 text-copper-600"
              aria-hidden="true"
            >
              <HardDrive size={18} strokeWidth={1.75} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Exitosos
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-signal-green tabular-nums">
                {exitosos}
              </p>
            </div>
            <div
              className="flex size-9 items-center justify-center rounded-md bg-signal-green-soft text-signal-green"
              aria-hidden="true"
            >
              <CheckCircle2 size={18} strokeWidth={1.75} />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Fallidos
              </p>
              <p className="font-display mt-1 text-2xl font-bold text-signal-red tabular-nums">
                {fallidos}
              </p>
            </div>
            <div
              className="flex size-9 items-center justify-center rounded-md bg-signal-red-soft text-signal-red"
              aria-hidden="true"
            >
              <XCircle size={18} strokeWidth={1.75} />
            </div>
          </div>
        </div>
      )}

      {loading && backups.length === 0 ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      ) : backups.length === 0 ? (
        <EmptyState
          icon={DatabaseBackup}
          title="No hay respaldos registrados."
          description="Ejecutá un respaldo manual para generar la primera copia de seguridad."
        />
      ) : (
        <Table data-testid="tabla-backups" className="min-w-[640px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Fecha</TableHead>
              <TableHead>Tamaño</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Resultado</TableHead>
              <TableHead>Archivo</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {backups.map((respaldo) => (
              <TableRow key={respaldo.idBackup} data-testid="fila-backup">
                <TableCell className="font-mono text-xs tabular-nums">
                  {formatearFechaHora(respaldo.fechaBackup)}
                </TableCell>
                <TableCell className="font-mono text-xs font-medium tabular-nums">
                  {respaldo.tamanoMb} MB
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{respaldo.tipoBackup}</Badge>
                </TableCell>
                <TableCell>
                  <StatusBadge
                    status={respaldo.exitoso ? 'VALIDADO' : 'VENCIDO'}
                    label={respaldo.exitoso ? 'Exitoso' : 'Fallido'}
                    size="sm"
                  />
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {respaldo.nombreArchivo}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
