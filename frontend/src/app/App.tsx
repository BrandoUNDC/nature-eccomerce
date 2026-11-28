import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AdminLoginPage } from '@/features/auth/components/AdminLoginPage';
import { RequireAdminAuth } from '@/features/auth/components/RequireAdminAuth';
import { AdminCategoriesManager } from '@/features/catalog/components/AdminCategoriesManager';
import { AdminProductsManager } from '@/features/catalog/components/AdminProductsManager';
import { AdminOrdersManager } from '@/features/orders/components/AdminOrdersManager';
import { WhatsAppSettingsView } from '@/features/store-settings/components/WhatsAppSettingsView';
import { AdminLayout } from './layouts/AdminLayout';
import { StorefrontPage } from './layouts/StorefrontLayout';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<StorefrontPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />

          <Route path="/admin" element={<RequireAdminAuth />}>
            <Route element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/productos" replace />} />
              <Route path="productos" element={<AdminProductsManager />} />
              <Route path="pedidos" element={<AdminOrdersManager />} />
              <Route path="categorias" element={<AdminCategoriesManager />} />
              <Route path="configuracion" element={<WhatsAppSettingsView />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#FCFBF8',
            border: '1px solid #E2DDD3',
            color: '#1B1A17',
            fontFamily: '"DM Sans", system-ui, sans-serif',
          },
        }}
      />
    </QueryClientProvider>
  );
}
