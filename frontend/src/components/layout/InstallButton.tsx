import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** Botón "Instalar app" que captura el evento beforeinstallprompt. */
export function InstallButton() {
  const [evento, setEvento] = useState<BeforeInstallPromptEvent | null>(null);
  const [instalando, setInstalando] = useState(false);

  useEffect(() => {
    const capturar = (e: Event) => {
      e.preventDefault();
      setEvento(e as BeforeInstallPromptEvent);
    };
    const instalado = () => setEvento(null);

    window.addEventListener('beforeinstallprompt', capturar);
    window.addEventListener('appinstalled', instalado);
    return () => {
      window.removeEventListener('beforeinstallprompt', capturar);
      window.removeEventListener('appinstalled', instalado);
    };
  }, []);

  if (!evento) return null;

  async function instalar() {
    if (!evento) return;
    setInstalando(true);
    await evento.prompt();
    const { outcome } = await evento.userChoice;
    setInstalando(false);
    if (outcome === 'accepted') {
      setEvento(null);
    }
  }

  return (
    <Button
      onClick={() => void instalar()}
      disabled={instalando}
      variant="outline"
      size="sm"
      className="border-white/25 bg-white/10 text-white shadow-none hover:bg-white/20 hover:text-white"
    >
      <Download size={14} strokeWidth={1.75} aria-hidden="true" />
      {instalando ? 'Instalando…' : 'Instalar app'}
    </Button>
  );
}
