import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, MapPin, Truck, User, X } from 'lucide-react';
import { toast } from 'sonner';
import { settingsApi } from '@/features/store-settings/api/settings.api';
import { ApiClientError } from '@/lib/api-client';
import { cn, formatCurrency } from '@/lib/utils';
import { Badge } from '@/shared/ui/atoms/badge';
import { Button } from '@/shared/ui/atoms/button';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { ordersApi } from '../api/orders.api';
import { OrderStatus } from '../types/orders.types';

const FILTER_TABS: Array<{ label: string; value?: OrderStatus }> = [
  { label: 'Pendientes', value: 'PENDIENTE' },
  { label: 'Confirmados', value: 'CONFIRMADO' },
  { label: 'Cancelados', value: 'CANCELADO' },
  { label: 'Todos', value: undefined },
];

export function AdminOrdersManager() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<OrderStatus | undefined>('PENDIENTE');

  const { data: settings } = useQuery({
    queryKey: ['public-settings'],
    queryFn: settingsApi.getPublicSettings,
  });
  const currencySymbol = settings?.currencySymbol ?? 'S/';

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders', statusFilter ?? 'ALL'],
    queryFn: () => ordersApi.listOrders(statusFilter),
    refetchInterval: 20_000,
  });

  const confirmMutation = useMutation({
    mutationFn: (orderId: number) => ordersApi.confirmOrder(orderId),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(`Pedido ${updated.orderCode} confirmado · Stock descontado automáticamente.`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'No se pudo confirmar el pedido.');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (orderId: number) => ordersApi.cancelOrder(orderId),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.info(`Pedido ${updated.orderCode} marcado como cancelado.`);
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'No se pudo cancelar el pedido.');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl text-foreground sm:text-3xl">Pedidos vía WhatsApp</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cada vez que un visitante pulsa &ldquo;Comprar por WhatsApp&rdquo;, su lista queda registrada aquí. Confírmala en un clic cuando concrete la compra para descontar el stock real.
        </p>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
        {FILTER_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary/75 text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center font-mono text-xs text-muted-foreground">
          Cargando bandeja de pedidos...
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          title="No hay pedidos en esta bandeja"
          description="Cuando un cliente envíe su carrito hacia WhatsApp desde la tienda pública, aparecerá aquí listo para confirmar."
        />
      ) : (
        <div className="space-y-3.5">
          {orders.map((order) => {
            const formattedDate = new Date(order.createdAt).toLocaleString('es-PE', {
              dateStyle: 'medium',
              timeStyle: 'short',
            });

            return (
              <div
                key={order.id}
                className="rounded-lg border border-border bg-card p-5 transition-colors hover:border-foreground/20"
              >
                <div className="flex flex-col justify-between gap-3 border-b border-border/70 pb-3.5 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {order.orderCode}
                    </span>
                    {order.status === 'PENDIENTE' && (
                      <Badge variant="warning">Pendiente de confirmar</Badge>
                    )}
                    {order.status === 'CONFIRMADO' && (
                      <Badge variant="success">Confirmado · Stock descontado</Badge>
                    )}
                    {order.status === 'CANCELADO' && <Badge variant="muted">Cancelado</Badge>}

                    <span className="font-mono text-xs text-muted-foreground">{formattedDate}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    {order.customerName && (
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <User className="h-3.5 w-3.5 text-muted-foreground" />
                        {order.customerName}
                      </span>
                    )}
                    {order.deliveryType === 'ENVIO' && (
                      <span className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5 font-medium text-foreground">
                        <Truck className="h-3 w-3" />
                        Envío
                      </span>
                    )}
                    {order.deliveryType === 'RECOJO' && (
                      <span className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5 font-medium text-foreground">
                        <MapPin className="h-3 w-3" />
                        Recojo
                      </span>
                    )}
                  </div>
                </div>

                {/* Items List */}
                <div className="mt-3.5 divide-y divide-border/50">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-1.5 text-sm"
                    >
                      <div>
                        <span className="font-mono text-xs font-medium text-primary">
                          {item.quantity}x
                        </span>{' '}
                        <span className="text-foreground">{item.productNameSnapshot}</span>{' '}
                        <span className="font-mono text-xs text-muted-foreground">
                          ({item.presentationSnapshot})
                        </span>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-foreground">
                        {formatCurrency(item.subtotal, currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Order Footer & Actions */}
                <div className="mt-4 flex flex-col items-start justify-between gap-3 border-t border-border/70 pt-3.5 sm:flex-row sm:items-center">
                  <div className="font-mono text-sm">
                    <span className="text-muted-foreground">Total: </span>
                    <span className="font-semibold tabular-nums text-foreground">
                      {formatCurrency(order.totalAmount, currencySymbol)}
                    </span>
                  </div>

                  {order.status === 'PENDIENTE' && (
                    <div className="flex w-full items-center gap-2 sm:w-auto">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={cancelMutation.isPending || confirmMutation.isPending}
                        onClick={() => cancelMutation.mutate(order.id)}
                        className="flex-1 sm:flex-initial"
                      >
                        <X className="h-3.5 w-3.5" />
                        Descartar
                      </Button>
                      <Button
                        size="sm"
                        disabled={confirmMutation.isPending || cancelMutation.isPending}
                        onClick={() => confirmMutation.mutate(order.id)}
                        className="flex-1 sm:flex-initial"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Confirmar y descontar stock
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
