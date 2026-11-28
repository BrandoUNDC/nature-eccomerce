import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Product } from '@/features/catalog/types/catalog.types';
import { CartItem, DeliveryOption } from '../types/cart.types';

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  customerName: string;
  deliveryType: DeliveryOption | null;

  openCart: () => void;
  closeCart: () => void;
  setCustomerName: (name: string) => void;
  toggleDeliveryType: (type: DeliveryOption) => void;

  addItem: (product: Product, qty?: number) => { added: boolean; capped: boolean };
  setQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
  syncWithCatalog: (products: Product[]) => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,
      customerName: '',
      deliveryType: null,

      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      setCustomerName: (customerName) => set({ customerName }),
      toggleDeliveryType: (type) =>
        set((state) => ({
          deliveryType: state.deliveryType === type ? null : type,
        })),

      addItem: (product, qty = 1) => {
        if (product.stock <= 0 || !product.isActive) {
          return { added: false, capped: true };
        }
        const existing = get().items.find((i) => i.productId === product.id);
        const currentQty = existing?.quantity ?? 0;
        if (currentQty >= product.stock) {
          return { added: false, capped: true };
        }

        const nextQty = Math.min(currentQty + qty, product.stock);
        const capped = currentQty + qty > product.stock;

        set((state) => {
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.productId === product.id
                  ? {
                      ...i,
                      price: product.price,
                      maxStock: product.stock,
                      quantity: nextQty,
                    }
                  : i
              ),
            };
          }
          return {
            items: [
              ...state.items,
              {
                productId: product.id,
                name: product.name,
                slug: product.slug,
                presentation: product.presentation,
                price: product.price,
                imageUrl: product.imageUrl,
                quantity: nextQty,
                maxStock: product.stock,
              },
            ],
          };
        });

        return { added: true, capped };
      },

      setQuantity: (productId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return { items: state.items.filter((i) => i.productId !== productId) };
          }
          return {
            items: state.items.map((i) =>
              i.productId === productId
                ? { ...i, quantity: Math.min(quantity, i.maxStock) }
                : i
            ),
          };
        }),

      removeItem: (productId) =>
        set((state) => ({
          items: state.items.filter((i) => i.productId !== productId),
        })),

      clearCart: () => set({ items: [] }),

      // Keeps cart quantities and prices aligned with real database stock whenever catalog refreshes
      syncWithCatalog: (products) => {
        if (products.length === 0) return;
        const map = new Map(products.map((p) => [p.id, p]));
        set((state) => ({
          items: state.items
            .map((item) => {
              const live = map.get(item.productId);
              if (!live) return item;
              if (!live.isActive || live.stock <= 0) {
                return { ...item, maxStock: 0, quantity: 0 };
              }
              return {
                ...item,
                name: live.name,
                presentation: live.presentation,
                price: live.price,
                imageUrl: live.imageUrl,
                maxStock: live.stock,
                quantity: Math.min(item.quantity, live.stock),
              };
            })
            .filter((item) => item.quantity > 0),
        }));
      },
    }),
    {
      name: 'vereda_cart_v1',
      partialize: (state) => ({
        items: state.items,
        customerName: state.customerName,
        deliveryType: state.deliveryType,
      }),
    }
  )
);
