import { Minus, Plus, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore } from '@/features/cart/stores/cart.store';
import { cn, formatCurrency, resolveAssetUrl } from '@/lib/utils';
import { Button } from '@/shared/ui/atoms/button';
import { StockBadge } from '@/shared/ui/molecules/stock-badge';
import { Product } from '../types/catalog.types';

interface ProductCardProps {
  product: Product;
  currencySymbol: string;
  onSelectProduct: (product: Product) => void;
}

export function ProductCard({ product, currencySymbol, onSelectProduct }: ProductCardProps) {
  const cartItem = useCartStore((s) => s.items.find((i) => i.productId === product.id));
  const addItem = useCartStore((s) => s.addItem);
  const setQuantity = useCartStore((s) => s.setQuantity);
  const openCart = useCartStore((s) => s.openCart);

  const qtyInCart = cartItem?.quantity ?? 0;
  const isOutOfStock = product.stock <= 0;
  const imageSrc = resolveAssetUrl(product.imageUrl);

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = addItem(product, 1);
    if (!res.added) {
      toast.info(`Stock máximo alcanzado (${product.stock} disponibles).`);
      return;
    }
    toast.success(`${product.name} agregado`, {
      description: `${product.presentation} · ${formatCurrency(product.price, currencySymbol)}`,
      action: {
        label: 'Ver pedido',
        onClick: () => openCart(),
      },
    });
  };

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (qtyInCart >= product.stock) {
      toast.info(`Solo quedan ${product.stock} unidades en stock.`);
      return;
    }
    setQuantity(product.id, qtyInCart + 1);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuantity(product.id, qtyInCart - 1);
  };

  return (
    <article
      onClick={() => onSelectProduct(product)}
      className={cn(
        'group flex cursor-pointer flex-col rounded-lg border border-border/80 bg-card p-3.5 transition-colors duration-200 hover:border-foreground/25',
        isOutOfStock && 'opacity-80'
      )}
    >
      {/* Editorial 4:5 Image Frame */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-md bg-secondary">
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={product.name}
            loading="lazy"
            className={cn(
              'h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]',
              isOutOfStock && 'grayscale-[35%]'
            )}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
            <span className="font-serif text-3xl italic text-muted-foreground/50">
              {product.name.slice(0, 2)}
            </span>
            <span className="mt-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground/70">
              {product.presentation}
            </span>
          </div>
        )}

        <div className="absolute left-2.5 top-2.5">
          <StockBadge stock={product.stock} />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectProduct(product);
          }}
          aria-label={`Ver detalle de ${product.name}`}
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-border/80 bg-card/90 px-2.5 py-1 text-[11px] font-medium text-foreground opacity-0 backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100"
        >
          <Eye className="h-3 w-3" />
          Ficha
        </button>
      </div>

      {/* Product Typography Block */}
      <div className="mt-3.5 flex flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
          <span className="truncate">{product.categoryName ?? 'Botica'}</span>
          <span className="shrink-0">{product.presentation}</span>
        </div>

        <h3 className="mt-1.5 font-serif text-[19px] font-normal leading-snug text-foreground transition-colors group-hover:text-primary">
          {product.name}
        </h3>

        {product.shortNote && (
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
            {product.shortNote}
          </p>
        )}

        {/* Price & Tactile Cart Control */}
        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3">
            <span className="font-mono text-[15px] font-medium tabular-nums text-foreground">
              {formatCurrency(product.price, currencySymbol)}
            </span>

            {isOutOfStock ? (
              <span className="rounded-md bg-secondary px-3 py-1.5 font-mono text-xs text-muted-foreground">
                Sin stock
              </span>
            ) : qtyInCart > 0 ? (
              <div
                onClick={(e) => e.stopPropagation()}
                className="inline-flex h-9 items-center rounded-md border border-primary/30 bg-primary/5 px-1"
              >
                <button
                  type="button"
                  onClick={handleDecrement}
                  aria-label="Disminuir cantidad"
                  className="flex h-7 w-7 items-center justify-center rounded text-primary transition-colors hover:bg-primary/10"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[2rem] text-center font-mono text-xs font-medium tabular-nums text-primary">
                  {qtyInCart}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  disabled={qtyInCart >= product.stock}
                  aria-label="Aumentar cantidad"
                  className="flex h-7 w-7 items-center justify-center rounded text-primary transition-colors hover:bg-primary/10 disabled:opacity-35"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Button size="sm" onClick={handleAdd} className="h-9 px-3.5">
                <Plus className="h-3.5 w-3.5" />
                Agregar
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
