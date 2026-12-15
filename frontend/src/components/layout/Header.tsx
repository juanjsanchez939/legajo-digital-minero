import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { RelojVivo } from './RelojVivo';
import { InstallButton } from './InstallButton';

export function Header() {
  const { usuario } = useAuth();

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-mining-900 px-4 py-3 text-white shadow-sm">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-blue-100"
            aria-hidden="true"
          >
            <ShieldCheck size={19} strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold leading-tight tracking-tight sm:text-lg">
              Legajo Minero
            </h1>
            {usuario && (
              <p className="truncate text-xs text-blue-200">
                {usuario.nombreCompleto}
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <RelojVivo
            conPulso
            className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-xs font-medium text-blue-50 sm:text-sm"
          />
          <InstallButton />
        </div>
      </div>
    </header>
  );
}
