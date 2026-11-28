import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '@/features/cart/stores/cart.store';
import { formatCurrency, resolveAssetUrl } from '@/lib/utils';
import { Button } from '@/shared/ui/atoms/button';
import { StockBadge } from '@/shared/ui/molecules/stock-badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/shared/ui/organisms/dialog';
import { Product } from '../types/catalog.types';

interface ProductDetailDialogProps {
  product: Product | null;
  currencySymbol: string;
  onClose: () => void;
}

export function ProductDetailDialog({
  product,
  currencySymbol,
  onClose,
}: ProductDetailDialogProps) {
  const cartItem = useCartStore((s) =>
    product ? s.items.find((i) => i.productId === product.id) : undefined
  );
  const addItem = useCartStore((s) => s.addItem);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const openCart = useCartStore((s) => s.openCart);

  if (!product) return null;

  const qtyInCart = cartItem?.quantity ?? 0;
  const isOutOfStock = product.stock <= 0;
  const imageSrc = resolveAssetUrl(product.imageUrl);
  const benefitTags = product.benefits
    ? product.benefits
        .split(/[·,•]/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const handlePrimaryAdd = () => {
    const res = addItem(product, 1);
    if (!res.added) {
      toast.info(`Stock máximo disponible: ${product.stock}.`);
      return;
    }
    toast.success(`${product.name} agregado al pedido`);
  };

  return (
    <Dialog open={Boolean(product)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl overflow-hidden p-0 sm:grid sm:grid-cols-12 sm:gap-0">
        {/* Left Photo Column */}
        <div className="relative aspect-[4/4] bg-secondary sm:col-span-5 sm:aspect-auto sm:min-h-[420px]">
          {imageSrc ? (
            <img
              src={imageSrc}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-8">
              <span className="font-serif text-4xl italic text-muted-foreground/45">
                {product.name.slice(0, 2)}
              </span>
            </div>
          )}
          <div className="absolute left-3 top-3">
            <StockBadge stock={product.stock} />
          </div>
        </div>

        {/* Right Editorial Spec Sheet */}
        <div className="flex flex-col justify-between p-6 sm:col-span-7 sm:p-7">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
              {product.categoryName ?? 'Catálogo Natural'} · {product.presentation}
            </p>

            <DialogTitle className="mt-2 font-serif text-2xl leading-tight text-foreground sm:text-[26px]">
              {product.name}
            </DialogTitle>

            <p className="mt-2 font-mono text-lg font-medium tabular-nums text-foreground">
              {formatCurrency(product.price, currencySymbol)}
            </p>

            <DialogDescription className="mt-4 text-sm leading-relaxed text-foreground/85">
              {product.description || product.shortNote || 'Producto natural de origen seleccionado.'}
            </DialogDescription>

            {benefitTags.length > 0 && (
              <div className="mt-5 border-t border-border/70 pt-4">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">
                  Notas & Propiedades
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {benefitTags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md border border-border bg-secondary/70 px-2.5 py-1 text-xs text-foreground/90"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-7 border-t border-border pt-4">
            {isOutOfStock ? (
              <Button disabled className="w-full" variant="secondary">
                Temporalmente agotado
              </Button>
            ) : qtyInCart > 0 ? (
              <div className="flex items-center gap-3">
                <div className="inline-flex h-10 items-center rounded-md border border-border bg-secondary/50 px-1.5">
                  <button
                    type="button"
                    onClick={() => setQuantity(product.id, qtyInCart - 1)}
                    className="flex h-7 w-7 items-center justify-center rounded hover:bg-card"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="min-w-[2.25rem] text-center font-mono text-sm font-medium tabular-nums">
                    {qtyInCart}
                  </span>
                  <button
                    type="button"
                    disabled={qtyInCart >= product.stock}
                    onClick={() => setQuantity(product.id, qtyInCart + 1)}
                    className="flex h-7 w-7 items-center justify-center rounded hover:bg-card disabled:opacity-35"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <Button
                  className="flex-1"
                  onClick={() => {
                    onClose();
                    openCart();
                  }}
                >
                  <ShoppingBag className="h-4 w-4" />
                  Ver pedido ({qtyInCart})
                </Button>
              </div>
            ) : (
              <Button className="w-full" size="lg" onClick={handlePrimaryAdd}>
                <Plus className="h-4 w-4" />
                Agregar al pedido · {formatCurrency(product.price, currencySymbol)}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
