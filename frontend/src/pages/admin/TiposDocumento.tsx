import { useState } from 'react';
import { FileCog, Pencil, Plus, Power } from 'lucide-react';
import { useTiposAdmin } from '@/hooks/useTiposAdmin';
import { apiFetch } from '@/lib/apiClient';
import { ModalTipoDocumento } from '@/components/admin/ModalTipoDocumento';
import type { DatosTipoDocumento } from '@/components/admin/ModalTipoDocumento';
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
import type { TipoDocumentoAdmin } from '@/types';

export default function TiposDocumento() {
  const { tipos, loading, error, refetch } = useTiposAdmin();
  const [modalAbierto, setModalAbierto] = useState(false);
  const [tipoEditando, setTipoEditando] = useState<
    TipoDocumentoAdmin | undefined
  >(undefined);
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
        await apiFetch(
          `/api/admin/tipos-documento/${tipoEditando.idTipoDocumento}`,
          {
            method: 'PUT',
            body: JSON.stringify(body),
          }
        );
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
      setErrorAccion(
        e instanceof Error ? e.message : 'Error al guardar el tipo'
      );
      return false;
    }
  }

  async function alternarActivo(tipo: TipoDocumentoAdmin) {
    setErrorAccion(null);
    try {
      await apiFetch(
        `/api/admin/tipos-documento/${tipo.idTipoDocumento}/activo`,
        {
          method: 'PATCH',
          body: JSON.stringify({ activo: !tipo.activo }),
        }
      );
      await refetch();
    } catch (e) {
      setErrorAccion(
        e instanceof Error
          ? e.message
          : 'Error al cambiar el estado del tipo'
      );
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={FileCog}
        title="Tipos de documento"
        subtitle="Catálogo de certificados obligatorios y opcionales exigidos en el legajo."
        actions={
          <Button type="button" variant="copper" size="sm" onClick={abrirNuevo}>
            <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Nuevo tipo</span>
          </Button>
        }
      />

      {(errorAccion ?? error) && (
        <AlertBanner variant="error">{errorAccion ?? error}</AlertBanner>
      )}

      {loading && tipos.length === 0 ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      ) : tipos.length === 0 ? (
        <EmptyState
          icon={FileCog}
          title="No hay tipos de documento configurados."
          description="Creá el primer tipo de documento para comenzar a exigir certificados."
        />
      ) : (
        <Table data-testid="tabla-tipos" className="min-w-[720px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Nombre</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Obligatorio</TableHead>
              <TableHead>Días de aviso</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tipos.map((tipo) => (
              <TableRow key={tipo.idTipoDocumento} data-testid="fila-tipo">
                <TableCell className="font-semibold text-foreground">
                  {tipo.nombre}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {tipo.descripcion ?? '—'}
                </TableCell>
                <TableCell>
                  {tipo.obligatorio ? (
                    <span className="inline-flex rounded-sm border border-copper-400/35 bg-copper-50 px-2 py-0.5 text-[11px] font-semibold text-copper-700">
                      Sí
                    </span>
                  ) : (
                    <Badge variant="outline">No</Badge>
                  )}
                </TableCell>
                <TableCell className="font-mono text-xs tabular-nums">
                  {tipo.diasAviso}
                </TableCell>
                <TableCell>
                  <StatusBadge
                    status={tipo.activo ? 'ACTIVO' : 'INACTIVO'}
                    size="sm"
                  />
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => abrirEditar(tipo)}
                    >
                      <Pencil size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>Editar</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void alternarActivo(tipo)}
                    >
                      <Power size={13} strokeWidth={1.75} aria-hidden="true" />
                      <span>{tipo.activo ? 'Desactivar' : 'Activar'}</span>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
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
