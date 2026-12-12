import { useAuth } from '@/contexts/AuthContext';
import { RelojVivo } from './RelojVivo';
import { InstallButton } from './InstallButton';

export function Header() {
  const { usuario } = useAuth();

  return (
    <header className="sticky top-0 z-10 bg-[#0f2e5a] px-4 py-3 text-white shadow-md">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold leading-tight">Legajo Minero</h1>
          {usuario && (
            <p className="text-xs text-blue-200">{usuario.nombreCompleto}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <RelojVivo className="font-mono text-sm text-blue-100" />
          <InstallButton />
        </div>
      </div>
    </header>
  );
}
