import { NavLink } from 'react-router-dom';
import { Home, FileText, Bell, QrCode, User } from 'lucide-react';
import { useAlertas } from '@/hooks/useAlertas';
import { BadgeNoLeidas } from '@/components/alertas/BadgeNoLeidas';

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
    <nav className="sticky bottom-0 z-10 border-t border-slate-200 bg-white">
      <ul className="mx-auto flex max-w-3xl items-center justify-around">
        {items.map(({ to, label, icon: Icono }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-xs ${
                  isActive
                    ? 'font-semibold text-[#0f2e5a]'
                    : 'text-slate-500 hover:text-slate-700'
                }`
              }
            >
              <span className="relative">
                <Icono size={20} aria-hidden />
                {label === 'Alertas' && (
                  <BadgeNoLeidas
                    cantidad={sinLeer}
                    className="absolute -right-2.5 -top-1.5"
                  />
                )}
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
