import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  ImageUp,
  Loader2,
  QrCode,
  RefreshCw,
  X,
} from 'lucide-react';
import { extraerQrToken } from '@/lib/qrToken';
import { useEscapeClose } from '@/hooks/useEscapeClose';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';

interface ModalEscanerQrProps {
  onCerrar: () => void;
  onDetectado: (qrToken: string) => void;
}

type EstadoCamara = 'iniciando' | 'activa' | 'error';

export function ModalEscanerQr({
  onCerrar,
  onDetectado,
}: ModalEscanerQrProps) {
  useEscapeClose(onCerrar);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const ultimoScanRef = useRef<number>(0);
  const detectadoRef = useRef<boolean>(false);

  const [estado, setEstado] = useState<EstadoCamara>('iniciando');
  const [errorCamara, setErrorCamara] = useState<string | null>(null);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);

  const detenerCamara = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const procesarValorLeido = useCallback(
    (valorCrudo: string) => {
      const token = extraerQrToken(valorCrudo);
      if (!token) {
        setErrorLectura(
          'El código QR escaneado no corresponde a un Legajo Minero válido.'
        );
        return;
      }
      detectadoRef.current = true;
      detenerCamara();
      onDetectado(token);
    },
    [detenerCamara, onDetectado]
  );

  useEffect(() => {
    let cancelado = false;
    detectadoRef.current = false;

    async function iniciar() {
      setEstado('iniciando');
      setErrorCamara(null);
      setErrorLectura(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setEstado('error');
        setErrorCamara(
          'Tu navegador no permite abrir la cámara en esta conexión. Podés usar "Leer desde imagen" o verificar por DNI.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelado) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
        if (cancelado) return;
        setEstado('activa');

        const escanearFrame = (timestamp: number) => {
          if (cancelado || detectadoRef.current) return;

          if (timestamp - ultimoScanRef.current >= 120) {
            ultimoScanRef.current = timestamp;
            const vid = videoRef.current;
            const canvas = canvasRef.current;
            if (
              vid &&
              canvas &&
              vid.readyState >= vid.HAVE_ENOUGH_DATA &&
              vid.videoWidth > 0 &&
              vid.videoHeight > 0
            ) {
              canvas.width = vid.videoWidth;
              canvas.height = vid.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const codigo = jsQR(img.data, img.width, img.height, {
                  inversionAttempts: 'dontInvert',
                });
                if (codigo?.data) {
                  procesarValorLeido(codigo.data);
                  return;
                }
              }
            }
          }

          rafRef.current = requestAnimationFrame(escanearFrame);
        };

        rafRef.current = requestAnimationFrame(escanearFrame);
      } catch (err) {
        if (cancelado) return;
        setEstado('error');
        const nombre = err instanceof DOMException ? err.name : '';
        if (nombre === 'NotAllowedError' || nombre === 'PermissionDeniedError') {
          setErrorCamara(
            'Permiso de cámara denegado. Habilitá el acceso en tu navegador o usá "Leer desde imagen".'
          );
        } else if (nombre === 'NotFoundError' || nombre === 'DevicesNotFoundError') {
          setErrorCamara(
            'No se detectó una cámara disponible en este dispositivo. Podés usar "Leer desde imagen".'
          );
        } else {
          setErrorCamara(
            'No se pudo iniciar la cámara. Verificá los permisos o usá "Leer desde imagen".'
          );
        }
      }
    }

    void iniciar();

    return () => {
      cancelado = true;
      detenerCamara();
    };
  }, [detenerCamara, intento, procesarValorLeido]);

  async function leerDesdeImagen(event: ChangeEvent<HTMLInputElement>) {
    const archivo = event.target.files?.[0];
    event.target.value = '';
    if (!archivo) return;

    setErrorLectura(null);
    try {
      const objectUrl = URL.createObjectURL(archivo);
      const imagen = new Image();
      await new Promise<void>((resolve, reject) => {
        imagen.onload = () => resolve();
        imagen.onerror = () => reject(new Error('No se pudo leer la imagen.'));
        imagen.src = objectUrl;
      });

      const canvas = canvasRef.current ?? document.createElement('canvas');
      canvas.width = imagen.naturalWidth || imagen.width;
      canvas.height = imagen.naturalHeight || imagen.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      URL.revokeObjectURL(objectUrl);

      if (!ctx || canvas.width === 0 || canvas.height === 0) {
        setErrorLectura('No se pudo procesar la imagen seleccionada.');
        return;
      }
      ctx.drawImage(imagen, 0, 0, canvas.width, canvas.height);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const codigo = jsQR(imgData.data, imgData.width, imgData.height);
      if (!codigo?.data) {
        setErrorLectura('No se detectó ningún código QR en la imagen.');
        return;
      }
      procesarValorLeido(codigo.data);
    } catch {
      setErrorLectura('No se pudo leer el archivo seleccionado.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-mining-950/70 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Escáner de código QR"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl animate-fade-up sm:rounded-2xl">
        {/* Cabecera */}
        <div className="bg-console-grid flex items-center justify-between border-b border-white/10 bg-mining-950 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div
              className="flex size-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-blue-200"
              aria-hidden="true"
            >
              <QrCode size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-sm font-bold leading-tight text-white">
                Escanear código QR
              </h2>
              <p className="text-xs text-blue-200/80">
                Apuntá la cámara al QR del trabajador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              detenerCamara();
              onCerrar();
            }}
            aria-label="Cerrar escáner"
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-blue-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Visor de cámara */}
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-mining-950">
            <video
              ref={videoRef}
              playsInline
              muted
              className="size-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />

            {/* Overlay de encuadre con esquinas y línea de escaneo */}
            {estado === 'activa' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center p-8"
              >
                <div className="relative size-full max-h-60 max-w-60 overflow-hidden rounded-xl">
                  {/* Esquinas del visor */}
                  <span className="absolute top-0 left-0 h-7 w-7 rounded-tl-xl border-t-4 border-l-4 border-emerald-400" />
                  <span className="absolute top-0 right-0 h-7 w-7 rounded-tr-xl border-t-4 border-r-4 border-emerald-400" />
                  <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-xl border-b-4 border-l-4 border-emerald-400" />
                  <span className="absolute right-0 bottom-0 h-7 w-7 rounded-br-xl border-r-4 border-b-4 border-emerald-400" />

                  {/* Línea de escaneo animada */}
                  <div className="absolute inset-x-2 top-2 bottom-2 overflow-hidden">
                    <div className="animate-scan-line h-0.5 w-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]" />
                  </div>
                </div>
              </div>
            )}

            {estado === 'iniciando' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-mining-950/90 text-blue-100">
                <Loader2
                  size={28}
                  strokeWidth={1.75}
                  className="animate-spin text-blue-300"
                  aria-hidden="true"
                />
                <p className="text-xs font-medium">Iniciando cámara…</p>
              </div>
            )}

            {estado === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-mining-950/95 p-6 text-center text-white">
                <div className="flex size-12 items-center justify-center rounded-full bg-white/10 text-amber-300">
                  <Camera size={22} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <p className="text-xs leading-relaxed text-blue-100/90">
                  {errorCamara}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIntento((n) => n + 1)}
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                >
                  <RefreshCw size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Reintentar cámara</span>
                </Button>
              </div>
            )}
          </div>

          {errorLectura && (
            <AlertBanner variant="error">{errorLectura}</AlertBanner>
          )}

          {/* Fallback para escanear desde foto/imagen */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted">
              <ImageUp size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>Leer desde imagen</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void leerDesdeImagen(e)}
                className="sr-only"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                detenerCamara();
                onCerrar();
              }}
              className="h-10 sm:w-28"
            >
              Cancelar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
