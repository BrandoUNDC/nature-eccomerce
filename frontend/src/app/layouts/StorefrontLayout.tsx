import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CartSheetDrawer } from '@/features/cart/components/CartSheetDrawer';
import { useCartStore } from '@/features/cart/stores/cart.store';
import { StorefrontCatalogView } from '@/features/catalog/components/StorefrontCatalogView';
import { settingsApi } from '@/features/store-settings/api/settings.api';
import { PublicStoreSettings } from '@/features/store-settings/types/settings.types';
import { cn, formatCurrency } from '@/lib/utils';
import { SearchInput } from '@/shared/ui/molecules/search-input';

const FALLBACK_SETTINGS: PublicStoreSettings = {
  storeName: 'Vereda Botica Natural',
  storeSubtitle: 'Extractos puros, despensa orgánica y herbolaria contemporánea.',
  currencySymbol: 'S/',
  pickupAddress: null,
  whatsappConfigured: true,
};

export function StorefrontPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const { data: settings = FALLBACK_SETTINGS } = useQuery({
    queryKey: ['public-settings'],
    queryFn: settingsApi.getPublicSettings,
    staleTime: 60_000,
  });

  const items = useCartStore((s) => s.items);
  const openCart = useCartStore((s) => s.openCart);
  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalPrice = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-background">
      {/* Quiet Top Strip */}
      <div className="border-b border-primary/15 bg-primary px-4 py-1.5 text-[11.5px] text-primary-foreground/90">
        <div className="mx-auto flex max-w-6xl items-center justify-center sm:justify-between">
          <span className="truncate">
            Pedidos directos vía WhatsApp
            <span className="hidden sm:inline"> · Sin registros ni pasarelas intermedias</span>
          </span>
          <span className="hidden font-mono text-[10.5px] text-primary-foreground/75 sm:inline">
            Stock actualizado en vivo
          </span>
        </div>
      </div>

      {/* Architectural Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-baseline gap-2.5">
            <span className="font-serif text-2xl tracking-tight text-foreground">
              {settings.storeName.split(' ')[0]}
            </span>
            <span className="hidden font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground sm:inline">
              {settings.storeName.split(' ').slice(1).join(' ') || 'Botica Natural'}
            </span>
          </Link>

          <div className="flex flex-1 items-center justify-end gap-3">
            <div className="hidden w-full max-w-xs sm:block">
              <SearchInput value={searchQuery} onChange={setSearchQuery} />
            </div>

            <button
              type="button"
              onClick={openCart}
              className={cn(
                'inline-flex h-10 items-center gap-2.5 rounded-md border px-3.5 text-sm font-medium transition-colors',
                totalCount > 0
                  ? 'border-primary bg-primary text-primary-foreground hover:bg-[#193122]'
                  : 'border-border bg-card text-foreground hover:bg-secondary/80'
              )}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Pedido</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 font-mono text-xs tabular-nums',
                  totalCount > 0
                    ? 'bg-primary-foreground/15 text-primary-foreground'
                    : 'bg-secondary text-muted-foreground'
                )}
              >
                {totalCount}
              </span>
              {totalCount > 0 && (
                <span className="hidden border-l border-primary-foreground/25 pl-2.5 font-mono text-xs tabular-nums sm:inline">
                  {formatCurrency(totalPrice, settings.currencySymbol)}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Catalog */}
      <main className="min-w-0 flex-1">
        <StorefrontCatalogView
          settings={settings}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      </main>

      {/* Minimalist Footer */}
      <footer className="border-t border-border bg-card/60">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-serif text-base text-foreground">{settings.storeName}</p>
            <p className="mt-0.5">
              Inventario sincronizado en tiempo real · Atención personalizada por WhatsApp.
            </p>
          </div>
          <div className="flex items-center gap-5 font-mono text-[11px]">
            {settings.pickupAddress && <span>{settings.pickupAddress}</span>}
            <Link to="/admin" className="underline-offset-4 hover:text-foreground hover:underline">
              Panel de gestión
            </Link>
          </div>
        </div>
      </footer>

      <CartSheetDrawer settings={settings} />
    </div>
  );
}
