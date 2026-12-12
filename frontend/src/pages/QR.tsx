import { useRef } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { useAuth } from '@/contexts/AuthContext';
import { RelojVivo } from '@/components/layout/RelojVivo';
import { Button } from '@/components/ui/button';

export default function QR() {
  const { usuario } = useAuth();
  const contenedorRef = useRef<HTMLDivElement>(null);

  if (!usuario) {
    return (
      <p role="alert" className="p-6 text-center text-sm text-red-600">
        No hay una sesión activa.
      </p>
    );
  }

  const urlVerificacion = `${window.location.origin}/verificacion/${usuario.qrToken}`;

  function descargar() {
    const canvas = contenedorRef.current?.querySelector('canvas');
    if (!canvas) return;
    const enlace = document.createElement('a');
    enlace.download = 'mi-qr-legajo.png';
    enlace.href = canvas.toDataURL('image/png');
    enlace.click();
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
        <QRCodeCanvas
          value={urlVerificacion}
          size={220}
          level="M"
          bgColor="#ffffff"
          fgColor="#0f2e5a"
        />
      </div>

      <p className="text-sm font-medium text-slate-700">DNI: {usuario.dni}</p>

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
