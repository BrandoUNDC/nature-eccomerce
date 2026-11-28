import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  FolderTree,
  LogOut,
  MessageSquareText,
  Package,
  Settings,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/stores/auth.store';
import { ordersApi } from '@/features/orders/api/orders.api';
import { cn } from '@/lib/utils';

export function AdminLayout() {
  const navigate = useNavigate();
  const { admin, clearSession } = useAuthStore();

  const { data: pendingOrders = [] } = useQuery({
    queryKey: ['orders', 'PENDIENTE'],
    queryFn: () => ordersApi.listOrders('PENDIENTE'),
    refetchInterval: 20_000,
  });

  const handleLogout = () => {
    clearSession();
    navigate('/admin/login', { replace: true });
  };

  const navItems = [
    {
      to: '/admin/productos',
      label: 'Productos & Stock',
      icon: Package,
    },
    {
      to: '/admin/pedidos',
      label: 'Pedidos WhatsApp',
      icon: MessageSquareText,
      badge: pendingOrders.length > 0 ? pendingOrders.length : undefined,
    },
    {
      to: '/admin/categorias',
      label: 'Categorías',
      icon: FolderTree,
    },
    {
      to: '/admin/configuracion',
      label: 'WhatsApp & Tienda',
      icon: Settings,
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link to="/admin/productos" className="font-serif text-xl text-foreground">
              Vereda
            </Link>
            <span className="rounded bg-secondary px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              Panel Admin
            </span>
          </div>

          <div className="flex items-center gap-4">
            <Link
              to="/"
              target="_blank"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver tienda
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            {admin && (
              <span className="hidden font-mono text-xs text-muted-foreground md:inline">
                {admin.email}
              </span>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <nav className="-mb-px flex gap-5 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex shrink-0 items-center gap-2 border-b-2 py-3 text-xs font-medium transition-colors',
                      isActive
                        ? 'border-primary text-foreground'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    )
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="rounded-full bg-[#FBF3E8] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#8F4F1A]">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
