import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ApiClientError } from '@/lib/api-client';
import { Button } from '@/shared/ui/atoms/button';
import { Input } from '@/shared/ui/atoms/input';
import { Label } from '@/shared/ui/atoms/label';
import { authApi } from '../api/auth.api';
import { useAuthStore } from '../stores/auth.store';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { token, setSession } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  if (token) {
    return <Navigate to="/admin/productos" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.login(email, password);
      setSession(res.token, res.admin);
      toast.success(`Bienvenido, ${res.admin.name}`);
      navigate('/admin/productos', { replace: true });
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-4 py-8">
      <div className="mx-auto w-full max-w-6xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver a la tienda
        </Link>
      </div>

      <div className="mx-auto w-full max-w-sm rounded-lg border border-border bg-card p-7 shadow-sm">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-primary">
          Administración
        </p>
        <h1 className="mt-1.5 font-serif text-2xl text-foreground">Acceso restringido</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Ingresa tus credenciales autorizadas para gestionar el catálogo y los pedidos.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="admin-email">Correo electrónico</Label>
            <Input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              placeholder="nombre@dominio.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="admin-password">Contraseña</Label>
            <Input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Verificando...' : 'Ingresar al panel'}
          </Button>
        </form>
      </div>

      <div className="text-center font-mono text-[11px] text-muted-foreground">
        Sesión protegida · Vereda
      </div>
    </div>
  );
}
