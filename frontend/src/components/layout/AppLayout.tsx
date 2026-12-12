import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { BottomNav } from './BottomNav';
import { OfflineIndicator } from './OfflineIndicator';

export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <Header />
      <OfflineIndicator />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-4">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
