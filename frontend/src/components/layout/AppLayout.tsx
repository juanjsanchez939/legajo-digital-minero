import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { OfflineIndicator } from './OfflineIndicator';
import { useOfflineSync } from '@/hooks/useOfflineSync';

export function AppLayout() {
  const location = useLocation();

  // Sincronización automática global mientras el usuario está dentro de la app
  useOfflineSync();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <OfflineIndicator />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">
        <div key={location.pathname} className="animate-fade-up">
          <Outlet />
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
