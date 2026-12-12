import { useState } from 'react';
import { useDocumentos } from '@/hooks/useDocumentos';
import { useOffline } from '@/contexts/OfflineContext';
import { ListaDocumentos } from '@/components/documentos/ListaDocumentos';
import { ModalCargaDocumento } from '@/components/documentos/ModalCargaDocumento';
import type { DatosCarga, DatosRenovacionModal } from '@/components/documentos/ModalCargaDocumento';
import { VisorArchivo } from '@/components/documentos/VisorArchivo';
import { Button } from '@/components/ui/button';
import type { Documento } from '@/types';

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

  const [modalAbierto, setModalAbierto] = useState(false);
  const [documentoRenovar, setDocumentoRenovar] = useState<Documento | null>(null);
  const [documentoVer, setDocumentoVer] = useState<Documento | null>(null);
  const [enviando, setEnviando] = useState(false);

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
    return ok;
  }

  async function confirmarRenovacion(
    idDocumento: number,
    datos: DatosRenovacionModal
  ) {
    setEnviando(true);
    const ok = await renovarDocumento(idDocumento, datos);
    setEnviando(false);
    return ok;
  }

  async function confirmarEliminar(documento: Documento) {
    const confirmado = window.confirm(
      `¿Seguro que querés eliminar "${documento.tipoNombre}"? Esta acción no se puede deshacer.`
    );
    if (!confirmado) return;
    await eliminarDocumento(documento.idDocumento);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-[#0f2e5a]">Mis documentos</h2>
        <Button
          onClick={abrirCarga}
          disabled={isOffline || loading}
          className="bg-[#0f2e5a] text-xs sm:text-sm"
        >
          Cargar / Renovar documento
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="p-4 text-center text-sm text-slate-500">Cargando…</p>
      ) : (
        <ListaDocumentos
          documentos={documentos}
          isOffline={isOffline}
          onVer={setDocumentoVer}
          onRenovar={abrirRenovacion}
          onEliminar={confirmarEliminar}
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
    </div>
  );
}
