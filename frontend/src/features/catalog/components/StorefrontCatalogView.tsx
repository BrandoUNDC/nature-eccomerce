import { useEffect, useMemo, useState } from 'react';
import { useCartStore } from '@/features/cart/stores/cart.store';
import { PublicStoreSettings } from '@/features/store-settings/types/settings.types';
import { useDebounce } from '@/hooks/useDebounce';
import { Button } from '@/shared/ui/atoms/button';
import { Skeleton } from '@/shared/ui/atoms/skeleton';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { SearchInput } from '@/shared/ui/molecules/search-input';
import { useCategories, useProducts } from '../hooks/useCatalog';
import { Product } from '../types/catalog.types';
import { CategoryFilterBar } from './CategoryFilterBar';
import { ProductCard } from './ProductCard';
import { ProductDetailDialog } from './ProductDetailDialog';

interface StorefrontCatalogViewProps {
  settings: PublicStoreSettings;
  searchQuery: string;
  onSearchChange: (val: string) => void;
}

export function StorefrontCatalogView({
  settings,
  searchQuery,
  onSearchChange,
}: StorefrontCatalogViewProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | undefined>(undefined);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);

  const debouncedSearch = useDebounce(searchQuery, 250);
  const { data: categories = [] } = useCategories(false);
  const { data: products = [], isLoading } = useProducts({
    categoryId: selectedCategoryId,
    search: debouncedSearch || undefined,
  });

  const syncWithCatalog = useCartStore((s) => s.syncWithCatalog);

  // Keep persisted cart aligned with live stock when full catalog loads
  useEffect(() => {
    if (!selectedCategoryId && !debouncedSearch && products.length > 0) {
      syncWithCatalog(products);
    }
  }, [products, selectedCategoryId, debouncedSearch, syncWithCatalog]);

  const visibleProducts = useMemo(() => {
    if (!onlyInStock) return products;
    return products.filter((p) => p.stock > 0);
  }, [products, onlyInStock]);

  const inStockCount = useMemo(
    () => products.filter((p) => p.stock > 0).length,
    [products]
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Compact Editorial Masthead — keeps products immediately visible above the fold */}
      <section className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-primary">
            Catálogo con inventario en tiempo real
          </p>
          <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-foreground sm:text-4xl">
            {settings.storeName}
          </h1>
          {settings.storeSubtitle && (
            <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
              {settings.storeSubtitle}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:items-end">
          <div className="w-full sm:hidden">
            <SearchInput value={searchQuery} onChange={onSearchChange} />
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            {products.length} {products.length === 1 ? 'producto' : 'productos'} ·{' '}
            <span className="text-foreground">{inStockCount} disponibles hoy</span>
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <CategoryFilterBar
        categories={categories}
        selectedCategoryId={selectedCategoryId}
        onSelectCategory={setSelectedCategoryId}
        onlyInStock={onlyInStock}
        onToggleOnlyInStock={() => setOnlyInStock((v) => !v)}
      />

      {/* Product Grid */}
      <section className="mt-7">
        {isLoading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="rounded-lg border border-border bg-card p-3.5">
                <Skeleton className="aspect-[4/5] w-full rounded-md" />
                <Skeleton className="mt-4 h-3 w-1/2" />
                <Skeleton className="mt-2 h-6 w-4/5" />
                <Skeleton className="mt-2 h-4 w-full" />
                <Skeleton className="mt-5 h-9 w-full" />
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <EmptyState
            title="No encontramos productos con esos filtros"
            description="Prueba buscando otro ingrediente o restablece los filtros activos para explorar todo el inventario."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedCategoryId(undefined);
                  setOnlyInStock(false);
                  onSearchChange('');
                }}
              >
                Ver todo el catálogo
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                currencySymbol={settings.currencySymbol}
                onSelectProduct={setActiveProduct}
              />
            ))}
          </div>
        )}
      </section>

      <ProductDetailDialog
        product={activeProduct}
        currencySymbol={settings.currencySymbol}
        onClose={() => setActiveProduct(null)}
      />
    </div>
  );
}
