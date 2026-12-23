import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, HardHat, Share2 } from 'lucide-react';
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
      {/* Credencial física digital Cordillera Industrial para garita */}
      <section className="bg-console-grid w-full overflow-hidden rounded-xl border border-mining-800 bg-mining-950 text-white shadow-xl">
        <div className="bg-safety-stripe h-1.5 w-full" aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <HardHat
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="text-copper-400"
            />
            <h2 className="font-display text-sm font-bold tracking-tight text-white">
              Mi código QR
            </h2>
          </div>
          <RelojVivo
            conFecha
            conPulso
            className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-xs font-medium text-stone-200"
          />
        </div>

        <div className="flex flex-col items-center px-6 py-6">
          {/* Quiet zone blanca pura con marcas de encuadre en cobre */}
          <div className="relative p-1.5">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 size-3.5 border-t-2 border-l-2 border-copper-400"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 size-3.5 border-t-2 border-r-2 border-copper-400"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 size-3.5 border-b-2 border-l-2 border-copper-400"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute right-0 bottom-0 size-3.5 border-r-2 border-b-2 border-copper-400"
            />
            <div
              ref={contenedorRef}
              className="rounded-lg bg-white p-5 shadow-md"
            >
              <QRCodeSVG
                value={urlVerificacion}
                size={220}
                level="M"
                bgColor="#ffffff"
                fgColor="#14181f"
              />
            </div>
          </div>

          <div className="mt-5 w-full border-t border-white/10 pt-4 text-center">
            <p className="font-display text-base font-bold text-white">
              {usuarioEfectivo.nombreCompleto}
            </p>
            <p className="mt-0.5 font-mono text-sm text-copper-400 tabular-nums">
              DNI: {usuarioEfectivo.dni}
            </p>
            {usuarioEfectivo.especialidad && (
              <p className="mt-0.5 text-xs text-stone-400">
                {usuarioEfectivo.especialidad}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="flex w-full gap-2.5">
        <Button onClick={descargar} variant="copper" size="lg" className="flex-1">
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
