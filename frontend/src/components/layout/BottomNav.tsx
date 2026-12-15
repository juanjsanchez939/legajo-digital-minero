import { NavLink } from 'react-router-dom';
import { Home, FileText, Bell, QrCode, User } from 'lucide-react';
import { useAlertas } from '@/hooks/useAlertas';
import { BadgeNoLeidas } from '@/components/alertas/BadgeNoLeidas';
import { cn } from '@/lib/utils';

const items = [
  { to: '/dashboard', label: 'Inicio', icon: Home },
  { to: '/documentos', label: 'Documentos', icon: FileText },
  { to: '/alertas', label: 'Alertas', icon: Bell },
  { to: '/qr', label: 'QR', icon: QrCode },
  { to: '/perfil', label: 'Perfil', icon: User },
];

export function BottomNav() {
  const { sinLeer } = useAlertas();

  return (
    <nav
      aria-label="Navegación principal"
      className="sticky bottom-0 z-20 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,46,90,0.06)] backdrop-blur-md"
    >
      <ul className="mx-auto flex max-w-3xl items-stretch justify-around px-1">
        {items.map(({ to, label, icon: Icono }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-95',
                  isActive
                    ? 'font-semibold text-mining-900'
                    : 'font-medium text-muted-foreground hover:text-foreground'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-mining-900"
                    />
                  )}
                  <span className="relative flex items-center justify-center">
                    <Icono
                      size={20}
                      strokeWidth={isActive ? 2.1 : 1.75}
                      aria-hidden="true"
                    />
                    {label === 'Alertas' && (
                      <BadgeNoLeidas
                        cantidad={sinLeer}
                        className="absolute -top-1.5 -right-2.5"
                      />
                    )}
                  </span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
