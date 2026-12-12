import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuth } from '@/contexts/AuthContext';
import { obtenerSnapshot } from '@/lib/offlineDb';
import { RelojVivo } from '@/components/layout/RelojVivo';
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
      <p role="alert" className="p-6 text-center text-sm text-red-600">
        No hay una sesión activa.
      </p>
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
    <div className="flex flex-col items-center gap-4">
      <h2 className="text-lg font-semibold text-[#0f2e5a]">Mi código QR</h2>

      <RelojVivo conFecha className="font-mono text-sm text-slate-600" />

      <div ref={contenedorRef} className="rounded-xl bg-white p-5 shadow-lg">
        <QRCodeSVG
          value={urlVerificacion}
          size={220}
          level="M"
          bgColor="#ffffff"
          fgColor="#0f2e5a"
        />
      </div>

      <p className="text-sm font-medium text-slate-700">DNI: {usuarioEfectivo.dni}</p>

      <div className="flex w-full max-w-xs gap-3">
        <Button onClick={descargar} className="flex-1 bg-[#0f2e5a]">
          Descargar QR
        </Button>
        <Button onClick={compartir} variant="outline" className="flex-1">
          Compartir
        </Button>
      </div>

      <p className="text-center text-xs text-slate-400">
        Presentá este código en la garita para la verificación. El reloj en
        vivo garantiza que la captura no sea reutilizable.
      </p>
    </div>
  );
}
