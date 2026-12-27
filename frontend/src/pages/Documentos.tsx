import { useMemo, useState } from 'react';
import { FileText, Upload } from 'lucide-react';
import { useDocumentos } from '@/hooks/useDocumentos';
import { useOffline } from '@/contexts/OfflineContext';
import { ListaDocumentos } from '@/components/documentos/ListaDocumentos';
import { ModalCargaDocumento } from '@/components/documentos/ModalCargaDocumento';
import type {
  DatosCarga,
  DatosRenovacionModal,
} from '@/components/documentos/ModalCargaDocumento';
import { VisorArchivo } from '@/components/documentos/VisorArchivo';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';
import type { Documento } from '@/types';

type FiltroDocumentos = 'TODOS' | 'VIGENTE' | 'PROXIMO' | 'CRITICO';

const FILTROS: Array<{ id: FiltroDocumentos; label: string }> = [
  { id: 'TODOS', label: 'Todos' },
  { id: 'VIGENTE', label: 'Vigentes' },
  { id: 'PROXIMO', label: 'Próximos / Revisión' },
  { id: 'CRITICO', label: 'Vencidos / Observados' },
];

export default function Documentos() {
  const {
    documentos,
    tiposDocumento,
    loading,
    error,
    cargarDocumento,
    renovarDocumento,
    eliminarDocumento,
  } = useDocumentos();
  const { isOffline } = useOffline();
  const { toast } = useToast();

  const [filtro, setFiltro] = useState<FiltroDocumentos>('TODOS');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [documentoRenovar, setDocumentoRenovar] = useState<Documento | null>(null);
  const [documentoVer, setDocumentoVer] = useState<Documento | null>(null);
  const [documentoEliminar, setDocumentoEliminar] = useState<Documento | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const documentosFiltrados = useMemo(() => {
    if (filtro === 'TODOS') return documentos;
    if (filtro === 'VIGENTE') {
      return documentos.filter(
        (d) => d.estado === 'VIGENTE' && d.estadoRevision === 'VALIDADO'
      );
    }
    if (filtro === 'PROXIMO') {
      return documentos.filter(
        (d) => d.estado === 'PROXIMO' || d.estadoRevision === 'PENDIENTE'
      );
    }
    return documentos.filter(
      (d) => d.estado === 'VENCIDO' || d.estadoRevision === 'OBSERVADO'
    );
  }, [documentos, filtro]);

  function abrirCarga() {
    setDocumentoRenovar(null);
    setModalAbierto(true);
  }

  function abrirRenovacion(documento: Documento) {
    setDocumentoRenovar(documento);
    setModalAbierto(true);
  }

  async function confirmarCarga(datos: DatosCarga) {
    setEnviando(true);
    const ok = await cargarDocumento(datos);
    setEnviando(false);
    if (ok) {
      toast({
        title: 'Documento cargado',
        description: 'Quedó enviado para validación de RRHH.',
        variant: 'success',
      });
    }
    return ok;
  }

  async function confirmarRenovacion(
    idDocumento: number,
    datos: DatosRenovacionModal
  ) {
    setEnviando(true);
    const ok = await renovarDocumento(idDocumento, datos);
    setEnviando(false);
    if (ok) {
      toast({
        title: 'Documento renovado',
        description: 'Se reemplazó el archivo anterior correctamente.',
        variant: 'success',
      });
    }
    return ok;
  }

  async function ejecutarEliminacion() {
    if (!documentoEliminar) return;
    setEliminando(true);
    const ok = await eliminarDocumento(documentoEliminar.idDocumento);
    setEliminando(false);
    if (ok) {
      toast({
        title: 'Documento eliminado',
        description: `Se eliminó "${documentoEliminar.tipoNombre}".`,
        variant: 'info',
      });
      setDocumentoEliminar(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        icon={FileText}
        title="Mis documentos"
        subtitle="Certificados cargados, estado de vigencia y revisión de RRHH."
        actions={
          <Button variant="copper" onClick={abrirCarga} disabled={isOffline || loading}>
            <Upload size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Cargar / Renovar documento</span>
          </Button>
        }
      />

      {error && <AlertBanner variant="error">{error}</AlertBanner>}

      {!loading && documentos.length > 0 && (
        <div
          className="flex gap-1.5 overflow-x-auto pb-1"
          role="group"
          aria-label="Filtrar documentos por estado"
        >
          {FILTROS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFiltro(item.id)}
              aria-pressed={filtro === item.id}
              className={cn(
                'shrink-0 cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                filtro === item.id
                  ? 'border-copper-500 bg-copper-500 text-white'
                  : 'border-border bg-card text-muted-foreground hover:border-copper-400/45 hover:bg-copper-50/60 hover:text-foreground'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-2.5">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : (
        <ListaDocumentos
          documentos={documentosFiltrados}
          isOffline={isOffline}
          onVer={setDocumentoVer}
          onRenovar={abrirRenovacion}
          onEliminar={setDocumentoEliminar}
        />
      )}

      {modalAbierto && (
        <ModalCargaDocumento
          tiposDocumento={tiposDocumento}
          documentoARenovar={documentoRenovar}
          errorServidor={error}
          enviando={enviando}
          onCerrar={() => setModalAbierto(false)}
          onCargar={confirmarCarga}
          onRenovar={confirmarRenovacion}
        />
      )}

      {documentoVer && (
        <VisorArchivo
          documento={documentoVer}
          onCerrar={() => setDocumentoVer(null)}
        />
      )}

      <ConfirmDialog
        open={documentoEliminar !== null}
        onOpenChange={(open) => {
          if (!open) setDocumentoEliminar(null);
        }}
        title="Eliminar documento"
        description={
          documentoEliminar
            ? `¿Seguro que querés eliminar "${documentoEliminar.tipoNombre}"? Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar"
        variant="destructive"
        loading={eliminando}
        onConfirm={ejecutarEliminacion}
      />
    </div>
  );
}
