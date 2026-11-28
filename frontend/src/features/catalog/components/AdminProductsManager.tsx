import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { settingsApi } from '@/features/store-settings/api/settings.api';
import { useDebounce } from '@/hooks/useDebounce';
import { ApiClientError } from '@/lib/api-client';
import { formatCurrency, resolveAssetUrl } from '@/lib/utils';
import { Button } from '@/shared/ui/atoms/button';
import { Switch } from '@/shared/ui/atoms/switch';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { SearchInput } from '@/shared/ui/molecules/search-input';
import { StockBadge } from '@/shared/ui/molecules/stock-badge';
import { catalogApi } from '../api/catalog.api';
import { useCategories, useProducts } from '../hooks/useCatalog';
import { Product } from '../types/catalog.types';
import { ProductFormDialog } from './ProductFormDialog';

function InlineStockEditor({ product }: { product: Product }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<string>(String(product.stock));
  const parsed = Number(draft);
  const isDirty = Number.isInteger(parsed) && parsed >= 0 && parsed !== product.stock;

  const stockMutation = useMutation({
    mutationFn: (nextStock: number) => catalogApi.updateStock(product.id, nextStock),
    onSuccess: (updated) => {
      setDraft(String(updated.stock));
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(`Stock de "${updated.name}" actualizado a ${updated.stock}`);
    },
    onError: (err) => {
      setDraft(String(product.stock));
      toast.error(err instanceof ApiClientError ? err.message : 'No se pudo ajustar el stock.');
    },
  });

  const stepStock = (delta: number) => {
    const next = Math.max(0, product.stock + delta);
    setDraft(String(next));
    stockMutation.mutate(next);
  };

  return (
    <div className="flex items-center gap-1.5">
      <div className="inline-flex h-8 items-center rounded-md border border-border bg-background px-1">
        <button
          type="button"
          disabled={product.stock <= 0 || stockMutation.isPending}
          onClick={() => stepStock(-1)}
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-secondary disabled:opacity-35"
          aria-label="Restar 1 al stock"
        >
          <Minus className="h-3 w-3" />
        </button>
        <input
          type="number"
          min={0}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && isDirty) {
              stockMutation.mutate(parsed);
            }
          }}
          className="w-12 bg-transparent text-center font-mono text-xs font-medium tabular-nums focus:outline-none"
        />
        <button
          type="button"
          disabled={stockMutation.isPending}
          onClick={() => stepStock(1)}
          className="flex h-6 w-6 items-center justify-center rounded hover:bg-secondary disabled:opacity-35"
          aria-label="Sumar 1 al stock"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>

      {isDirty && (
        <Button
          size="sm"
          className="h-8 px-2"
          disabled={stockMutation.isPending}
          onClick={() => stockMutation.mutate(parsed)}
          title="Guardar nuevo stock"
        >
          <Check className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}

export function AdminProductsManager() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const debouncedSearch = useDebounce(search, 200);
  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: settingsApi.getPublicSettings,
  });
  const currencySymbol = settings?.currencySymbol ?? 'S/';

  const { data: categories = [] } = useCategories(true);
  const { data: products = [], isLoading } = useProducts({
    search: debouncedSearch || undefined,
    includeAll: true,
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) => {
      const fd = new FormData();
      fd.append('isActive', String(isActive));
      return catalogApi.updateProduct(id, fd);
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(
        updated.isActive
          ? `"${updated.name}" ahora es visible en tienda`
          : `"${updated.name}" ocultado de la tienda`
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => catalogApi.deleteProduct(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      toast.success(
        res.deleted
          ? 'Producto eliminado permanentemente.'
          : 'El producto tiene pedidos previos; fue desactivado para conservar el historial.'
      );
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'No se pudo eliminar.');
    },
  });

  const metrics = useMemo(() => {
    const total = products.length;
    const low = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
    const out = products.filter((p) => p.stock === 0).length;
    const active = products.filter((p) => p.isActive).length;
    return { total, low, out, active };
  }, [products]);

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-serif text-2xl text-foreground sm:text-3xl">
            Inventario y Productos
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ajusta el stock en vivo con un clic o agrega nuevos productos al catálogo.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingProduct(null);
            setDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Nuevo producto
        </Button>
      </div>

      {/* Architectural Inventory Summary Strip */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-4">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
            Total ítems
          </p>
          <p className="mt-1 font-mono text-xl font-medium tabular-nums">{metrics.total}</p>
        </div>
        <div className="border-l border-border pl-4">
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
            Visibles en web
          </p>
          <p className="mt-1 font-mono text-xl font-medium tabular-nums text-[#214830]">
            {metrics.active}
          </p>
        </div>
        <div className="border-t border-border pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
            Stock bajo (≤ 5)
          </p>
          <p className="mt-1 font-mono text-xl font-medium tabular-nums text-[#8C4D19]">
            {metrics.low}
          </p>
        </div>
        <div className="border-l border-t border-border pl-4 pt-3 sm:border-t-0 sm:pt-0">
          <p className="font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
            Agotados (0)
          </p>
          <p className="mt-1 font-mono text-xl font-medium tabular-nums text-muted-foreground">
            {metrics.out}
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="max-w-sm">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Filtrar por nombre o propiedad..."
        />
      </div>

      {/* Product Table */}
      {isLoading ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center font-mono text-xs text-muted-foreground">
          Cargando inventario...
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          title="No hay productos registrados"
          description="Crea tu primer producto natural con su presentación, fotografía y stock real."
          action={
            <Button
              onClick={() => {
                setEditingProduct(null);
                setDialogOpen(true);
              }}
            >
              Crear primer producto
            </Button>
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/45 font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-3 font-medium">Producto</th>
                <th className="px-4 py-3 font-medium">Categoría</th>
                <th className="px-4 py-3 font-medium">Precio</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium">Stock rápido</th>
                <th className="px-4 py-3 font-medium text-center">Visible</th>
                <th className="px-4 py-3 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {products.map((p) => {
                const img = resolveAssetUrl(p.imageUrl);
                return (
                  <tr key={p.id} className="transition-colors hover:bg-secondary/25">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-12 w-10 shrink-0 overflow-hidden rounded border border-border bg-secondary">
                          {img ? (
                            <img src={img} alt={p.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center font-serif text-xs italic text-muted-foreground">
                              {p.name.slice(0, 2)}
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{p.name}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {p.presentation}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {p.categoryName ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium tabular-nums">
                      {formatCurrency(p.price, currencySymbol)}
                    </td>
                    <td className="px-4 py-3">
                      <StockBadge key={`badge-${p.id}-${p.stock}`} stock={p.stock} compact />
                    </td>
                    <td className="px-4 py-3">
                      <InlineStockEditor key={`editor-${p.id}-${p.stock}`} product={p} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Switch
                        checked={p.isActive}
                        onCheckedChange={(checked) =>
                          toggleActiveMutation.mutate({ id: p.id, isActive: checked })
                        }
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            setEditingProduct(p);
                            setDialogOpen(true);
                          }}
                          title="Editar ficha completa"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => {
                            if (window.confirm(`¿Eliminar "${p.name}"?`)) {
                              deleteMutation.mutate(p.id);
                            }
                          }}
                          title="Eliminar producto"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ProductFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        product={editingProduct}
        categories={categories}
        currencySymbol={currencySymbol}
      />
    </div>
  );
}
