import { useAuth } from '@/contexts/AuthContext';
import { RelojVivo } from './RelojVivo';

export function Header() {
  const { usuario } = useAuth();

  return (
    <header className="sticky top-0 z-10 bg-[#0f2e5a] px-4 py-3 text-white shadow-md">
      <div className="mx-auto flex max-w-3xl items-center justify-between">
        <div>
          <h1 className="text-lg font-bold leading-tight">Legajo Minero</h1>
          {usuario && (
            <p className="text-xs text-blue-200">{usuario.nombreCompleto}</p>
          )}
        </div>
        <RelojVivo className="font-mono text-sm text-blue-100" />
      </div>
    </header>
  );
}
