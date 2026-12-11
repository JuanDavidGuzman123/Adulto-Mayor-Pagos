import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import {
  ChartIcon,
  HomeIcon,
  LogoutIcon,
  MenuIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldIcon,
  UploadIcon,
  UsersIcon,
  XIcon,
} from './Icons';
import { cn } from './ui';

type NavItem = { to: string; label: string; icon: (p: { size?: number; className?: string }) => JSX.Element; adminOnly?: boolean; end?: boolean };

const navItems: NavItem[] = [
  { to: '/', label: 'Inicio', icon: HomeIcon, end: true },
  { to: '/consultar', label: 'Consultar beneficiario', icon: SearchIcon },
  { to: '/pagos', label: 'Pagos registrados', icon: ReceiptIcon },
  { to: '/reportes', label: 'Reportes', icon: ChartIcon, adminOnly: true },
  { to: '/importar', label: 'Importar Excel', icon: UploadIcon, adminOnly: true },
  { to: '/usuarios', label: 'Gesti?n de oficinas', icon: UsersIcon, adminOnly: true },
];

function initials(name?: string) {
  if (!name) return 'U';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-inset ring-white/20">
        <ShieldIcon size={22} />
      </div>
      <div className="leading-tight">
        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-300">Programa</p>
        <p className="text-sm font-bold text-white">Adulto Mayor</p>
      </div>
    </div>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'ADMIN';

  const onLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col bg-brand-900">
      <div className="flex h-20 items-center border-b border-white/10 px-5">
        <Brand />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems
          .filter((item) => !item.adminOnly || isAdmin)
          .map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                    isActive ? 'bg-white/15 text-white shadow-sm' : 'text-slate-300 hover:bg-white/10 hover:text-white',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon size={19} className={cn('shrink-0 transition', isActive ? 'text-accent-500' : 'text-slate-400 group-hover:text-slate-200')} />
                    <span className="truncate">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-600 text-sm font-bold text-white">
            {initials(user?.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.fullName}</p>
            <p className="text-xs text-slate-300">{user?.role === 'ADMIN' ? 'Administrador' : 'Asesora'}</p>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <LogoutIcon size={18} className="text-slate-400" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}

export function Layout() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Sidebar escritorio */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent />
      </aside>

      {/* Drawer móvil */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-brand-950/50 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 animate-fade-in shadow-lift">
            <button
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-5 z-10 rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Cerrar menú"
            >
              <XIcon size={20} />
            </button>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label="Abrir menú"
            >
              <MenuIcon size={22} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium uppercase tracking-wide text-slate-400">Sistema de consulta y registro</p>
              <p className="truncate text-sm font-semibold text-brand-900">Pago Adulto Mayor</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-800">{user?.fullName}</p>
              <p className="text-xs text-slate-500">{isAdmin ? 'Administrador' : 'Asesora'}</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-900 text-xs font-bold text-white">
              {initials(user?.fullName)}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl p-4 md:p-6 lg:p-8">
          <div className="animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
