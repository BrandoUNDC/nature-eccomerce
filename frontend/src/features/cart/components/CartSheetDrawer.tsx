import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { PublicStoreSettings } from '@/features/store-settings/types/settings.types';
import { ApiClientError } from '@/lib/api-client';
import { cn, formatCurrency, resolveAssetUrl } from '@/lib/utils';
import { Button } from '@/shared/ui/atoms/button';
import { Input } from '@/shared/ui/atoms/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/shared/ui/organisms/sheet';
import { checkoutApi } from '../api/checkout.api';
import { useCartStore } from '../stores/cart.store';
import { StockConflictIssue } from '../types/cart.types';

interface CartSheetDrawerProps {
  settings: PublicStoreSettings;
}

export function CartSheetDrawer({ settings }: CartSheetDrawerProps) {
  const queryClient = useQueryClient();
  const {
    items,
    isOpen,
    closeCart,
    customerName,
    deliveryType,
    setCustomerName,
    toggleDeliveryType,
    setQuantity,
    removeItem,
    clearCart,
  } = useCartStore();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCheckout, setCreatedCheckout] = useState<{
    orderCode: string;
    whatsappUrl: string;
    totalAmount: number;
  } | null>(null);

  const totalItems = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotalAmount = items.reduce((acc, i) => acc + i.price * i.quantity, 0);

  const handleCheckout = async () => {
    if (items.length === 0) return;
    setIsSubmitting(true);

    try {
      const response = await checkoutApi.createWhatsAppCheckout({
        customerName: customerName.trim() || null,
        deliveryType: deliveryType ?? null,
        items: items.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
        })),
      });

      await queryClient.invalidateQueries({ queryKey: ['products'] });

      setCreatedCheckout({
        orderCode: response.order.orderCode,
        whatsappUrl: response.whatsappUrl,
        totalAmount: response.order.totalAmount,
      });

      // Open WhatsApp immediately in a new tab / native app
      window.open(response.whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'STOCK_CONFLICT') {
        const details = err.details as { stockIssues?: StockConflictIssue[] } | undefined;
        if (details?.stockIssues) {
          for (const issue of details.stockIssues) {
            setQuantity(issue.productId, issue.availableStock);
          }
        }
        await queryClient.invalidateQueries({ queryKey: ['products'] });
        toast.error('Actualizamos tu carrito según el stock real disponible.');
      } else if (err instanceof ApiClientError) {
        toast.error(err.message);
      } else {
        toast.error('No se pudo generar el enlace de WhatsApp. Intenta nuevamente.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinishAndClear = () => {
    clearCart();
    setCreatedCheckout(null);
    closeCart();
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setCreatedCheckout(null);
          closeCart();
        }
      }}
    >
      <SheetContent className="p-0">
        {/* Drawer Header */}
        <div className="border-b border-border px-6 py-5">
          <SheetTitle>Tu pedido</SheetTitle>
          <SheetDescription className="mt-0.5 font-mono text-[11px]">
            {totalItems === 0
              ? 'Aún no has seleccionado productos'
              : `${totalItems} ${totalItems === 1 ? 'unidad seleccionada' : 'unidades seleccionadas'} · Stock verificado`}
          </SheetDescription>
        </div>

        {/* Confirmation View after WhatsApp Redirect */}
        {createdCheckout ? (
          <div className="flex flex-1 flex-col justify-between p-6">
            <div className="rounded-lg border border-[#C5D8CC] bg-[#F2F7F4] p-5">
              <div className="flex items-center gap-2 text-[#1F4930]">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <p className="font-medium">Pedido {createdCheckout.orderCode} listo para enviar</p>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#335440]">
                Abrimos WhatsApp con el resumen completo de tu pedido por{' '}
                <span className="font-mono font-medium">
                  {formatCurrency(createdCheckout.totalAmount, settings.currencySymbol)}
                </span>
                . Si tu navegador no abrió la ventana automáticamente, usa el botón de abajo.
              </p>

              <a
                href={createdCheckout.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#1D4B32] px-4 text-sm font-medium text-[#FAF8F3] transition-colors hover:bg-[#153925]"
              >
                <MessageCircle className="h-4 w-4" />
                Abrir WhatsApp con mi lista
                <ArrowUpRight className="h-4 w-4" />
              </a>
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <Button variant="outline" className="w-full" onClick={handleFinishAndClear}>
                Vaciar carrito y volver a la tienda
              </Button>
              <button
                type="button"
                onClick={() => setCreatedCheckout(null)}
                className="w-full py-1.5 text-center text-xs text-muted-foreground hover:text-foreground"
              >
                Modificar mi lista de productos
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="font-serif text-xl text-foreground">Tu canasta está vacía</p>
            <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
              Explora nuestros extractos, mieles e infusiones y agrégalos para armar tu pedido directo por WhatsApp.
            </p>
            <Button variant="outline" className="mt-5" onClick={closeCart}>
              Explorar productos
            </Button>
          </div>
        ) : (
          <>
            {/* Scrollable Cart Lines */}
            <div className="flex-1 divide-y divide-border/80 overflow-y-auto px-6">
              {items.map((item) => {
                const img = resolveAssetUrl(item.imageUrl);
                const reachedMax = item.quantity >= item.maxStock;
                return (
                  <div key={item.productId} className="flex gap-3.5 py-4">
                    <div className="h-20 w-16 shrink-0 overflow-hidden rounded border border-border/60 bg-secondary">
                      {img ? (
                        <img src={img} alt={item.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif text-sm italic text-muted-foreground">
                          {item.name.slice(0, 2)}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-serif text-[15px] leading-snug text-foreground">
                            {item.name}
                          </h4>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {item.presentation} · {formatCurrency(item.price, settings.currencySymbol)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId)}
                          aria-label={`Quitar ${item.name}`}
                          className="rounded p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="inline-flex h-7 items-center rounded border border-border bg-background px-0.5">
                            <button
                              type="button"
                              onClick={() => setQuantity(item.productId, item.quantity - 1)}
                              className="flex h-6 w-6 items-center justify-center rounded hover:bg-secondary"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[1.75rem] text-center font-mono text-xs tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={reachedMax}
                              onClick={() => setQuantity(item.productId, item.quantity + 1)}
                              className="flex h-6 w-6 items-center justify-center rounded hover:bg-secondary disabled:opacity-35"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          {reachedMax && (
                            <span className="font-mono text-[10px] text-[#8C4D19]">
                              Máx. {item.maxStock}
                            </span>
                          )}
                        </div>

                        <span className="font-mono text-xs font-medium tabular-nums text-foreground">
                          {formatCurrency(item.price * item.quantity, settings.currencySymbol)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Minimalist & 100% Optional Customer Info + Checkout CTA */}
            <div className="border-t border-border bg-background/65 px-6 py-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground/85">
                    Personaliza tu mensaje
                  </span>
                  <span className="font-mono text-[10.5px] text-muted-foreground">Opcional</span>
                </div>

                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nombre y apellido (opcional)"
                  maxLength={90}
                  className="h-9 bg-card text-xs"
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => toggleDeliveryType('ENVIO')}
                    className={cn(
                      'inline-flex h-9 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors',
                      deliveryType === 'ENVIO'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <Truck className="h-3.5 w-3.5" />
                    Envío
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleDeliveryType('RECOJO')}
                    className={cn(
                      'inline-flex h-9 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors',
                      deliveryType === 'RECOJO'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground'
                    )}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    Recojo
                  </button>
                </div>

                {deliveryType === 'RECOJO' && settings.pickupAddress && (
                  <p className="text-[11px] text-muted-foreground">
                    Referencia de recojo: {settings.pickupAddress}
                  </p>
                )}
              </div>

              <div className="mt-4 border-t border-border pt-3.5">
                <div className="mb-3 flex items-baseline justify-between">
                  <span className="text-sm text-muted-foreground">Total estimado</span>
                  <span className="font-mono text-lg font-medium tabular-nums text-foreground">
                    {formatCurrency(subtotalAmount, settings.currencySymbol)}
                  </span>
                </div>

                {!settings.whatsappConfigured ? (
                  <div className="rounded-md border border-border bg-secondary p-3 text-center text-xs text-muted-foreground">
                    El administrador aún no ha vinculado un número de WhatsApp activo.
                  </div>
                ) : (
                  <Button
                    variant="whatsapp"
                    size="lg"
                    disabled={isSubmitting}
                    onClick={handleCheckout}
                    className="w-full justify-between px-5"
                  >
                    <span className="inline-flex items-center gap-2">
                      <MessageCircle className="h-4 w-4" />
                      {isSubmitting ? 'Verificando stock...' : 'Comprar por WhatsApp'}
                    </span>
                    <span className="font-mono text-xs opacity-90">
                      {formatCurrency(subtotalAmount, settings.currencySymbol)} →
                    </span>
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
