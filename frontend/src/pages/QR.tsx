import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, Share2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { obtenerSnapshot } from '@/lib/offlineDb';
import { RelojVivo } from '@/components/layout/RelojVivo';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import type { Usuario } from '@/types';

export default function QR() {
  const { usuario } = useAuth();
  const [usuarioSnapshot, setUsuarioSnapshot] = useState<Usuario | null>(null);
  const contenedorRef = useRef<HTMLDivElement>(null);

  // Modo solo-lectura offline: sin token, el usuario sale del snapshot
  useEffect(() => {
    if (usuario) return;
    let cancelado = false;
    void (async () => {
      const snapshot = await obtenerSnapshot();
      if (!cancelado && snapshot) {
        setUsuarioSnapshot(snapshot.usuario);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [usuario]);

  const usuarioEfectivo = usuario ?? usuarioSnapshot;

  if (!usuarioEfectivo) {
    return (
      <AlertBanner variant="error">No hay una sesión activa.</AlertBanner>
    );
  }

  const urlVerificacion = `${window.location.origin}/verificacion/${usuarioEfectivo.qrToken}`;

  function descargar() {
    const svg = contenedorRef.current?.querySelector('svg');
    if (!svg) return;
    const contenido = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([contenido], { type: 'image/svg+xml' });
    const objectUrl = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.download = 'mi-qr-legajo.svg';
    enlace.href = objectUrl;
    enlace.click();
    URL.revokeObjectURL(objectUrl);
  }

  function compartir() {
    if (navigator.share) {
      void navigator.share({
        title: 'Mi QR de verificación — Legajo Minero',
        url: urlVerificacion,
      });
    } else {
      descargar();
    }
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-4">
      {/* Credencial tipo Wallet Pass de alto contraste para escaneo en garita */}
      <section className="w-full overflow-hidden rounded-2xl border border-mining-800 bg-mining-950 text-white shadow-xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-blue-200"
            />
            <h2 className="text-sm font-bold tracking-tight text-white">
              Mi código QR
            </h2>
          </div>
          <RelojVivo
            conFecha
            conPulso
            className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-xs font-medium text-blue-50"
          />
        </div>

        <div className="flex flex-col items-center px-6 py-6">
          {/* Quiet zone blanca pura para lectura fiable con cámara en garita */}
          <div
            ref={contenedorRef}
            className="rounded-2xl bg-white p-5 shadow-lg ring-4 ring-white/15"
          >
            <QRCodeSVG
              value={urlVerificacion}
              size={220}
              level="M"
              bgColor="#ffffff"
              fgColor="#07182f"
            />
          </div>

          <div className="mt-5 text-center">
            <p className="text-base font-bold text-white">
              {usuarioEfectivo.nombreCompleto}
            </p>
            <p className="mt-0.5 font-mono text-sm text-blue-200 tabular-nums">
              DNI: {usuarioEfectivo.dni}
            </p>
            {usuarioEfectivo.especialidad && (
              <p className="mt-0.5 text-xs text-blue-200/75">
                {usuarioEfectivo.especialidad}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="flex w-full gap-2.5">
        <Button onClick={descargar} size="lg" className="flex-1">
          <Download size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Descargar QR</span>
        </Button>
        <Button onClick={compartir} variant="outline" size="lg" className="flex-1">
          <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>Compartir</span>
        </Button>
      </div>

      <p className="px-2 text-center text-xs leading-relaxed text-muted-foreground">
        Presentá este código en la garita para la verificación. El reloj en vivo
        garantiza que la captura no sea reutilizable.
      </p>
    </div>
  );
}
