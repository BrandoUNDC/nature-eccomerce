import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, KeyRound, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { authApi } from '@/features/auth/api/auth.api';
import { ApiClientError } from '@/lib/api-client';
import { Button } from '@/shared/ui/atoms/button';
import { Input } from '@/shared/ui/atoms/input';
import { Label } from '@/shared/ui/atoms/label';
import { Textarea } from '@/shared/ui/atoms/textarea';
import { settingsApi } from '../api/settings.api';

export function WhatsAppSettingsView() {
  const queryClient = useQueryClient();
  const { data: settings, isLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: settingsApi.getAdminSettings,
  });

  const [storeName, setStoreName] = useState('');
  const [storeSubtitle, setStoreSubtitle] = useState('');
  const [countryCode, setCountryCode] = useState('51');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [currencySymbol, setCurrencySymbol] = useState('S/');
  const [whatsappGreeting, setWhatsappGreeting] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (settings) {
      setStoreName(settings.storeName);
      setStoreSubtitle(settings.storeSubtitle);
      setCountryCode(settings.countryCode);
      setWhatsappNumber(settings.whatsappNumber);
      setCurrencySymbol(settings.currencySymbol);
      setWhatsappGreeting(settings.whatsappGreeting);
      setPickupAddress(settings.pickupAddress ?? '');
    }
  }, [settings]);

  const mutation = useMutation({
    mutationFn: () =>
      settingsApi.updateSettings({
        storeName,
        storeSubtitle,
        countryCode,
        whatsappNumber,
        currencySymbol,
        whatsappGreeting,
        pickupAddress: pickupAddress.trim() || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      queryClient.invalidateQueries({ queryKey: ['public-settings'] });
      toast.success('Configuración comercial guardada.');
    },
    onError: (err) => {
      toast.error(err instanceof ApiClientError ? err.message : 'Error al guardar configuración.');
    },
  });

  const passwordMutation = useMutation({
    mutationFn: () => authApi.changePassword(currentPassword, newPassword),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Contraseña actualizada correctamente.');
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiClientError ? err.message : 'No se pudo actualizar la contraseña.'
      );
    },
  });

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('La confirmación de la nueva contraseña no coincide.');
      return;
    }
    passwordMutation.mutate();
  };

  const cleanPrefix = countryCode.replace(/\D/g, '') || '51';
  const cleanPhone = whatsappNumber.replace(/\D/g, '') || '987654321';

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-2xl text-foreground sm:text-3xl">
          Configuración & Seguridad
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Define el número de WhatsApp receptor, la moneda, los textos de vitrina y tu clave de acceso.
        </p>
      </div>

      {isLoading ? (
        <div className="rounded-lg border border-border bg-card p-8 text-center font-mono text-xs text-muted-foreground">
          Cargando configuración...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Store Settings + Password Change */}
          <div className="space-y-6 lg:col-span-7">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                mutation.mutate();
              }}
              className="space-y-5 rounded-lg border border-border bg-card p-6"
            >
              <div>
                <h2 className="font-serif text-lg text-foreground">Datos comerciales y WhatsApp</h2>
                <p className="text-xs text-muted-foreground">
                  Todo cambio aquí se aplica al instante en el botón de compra de los clientes.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="space-y-1.5 sm:col-span-4">
                  <Label htmlFor="cfg-prefix">Prefijo país *</Label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-2.5 font-mono text-sm text-muted-foreground">
                      +
                    </span>
                    <Input
                      id="cfg-prefix"
                      required
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="pl-7 font-mono"
                      placeholder="51"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-8">
                  <Label htmlFor="cfg-phone">Número de WhatsApp receptor *</Label>
                  <Input
                    id="cfg-phone"
                    required
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className="font-mono"
                    placeholder="987654321"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                <div className="space-y-1.5 sm:col-span-8">
                  <Label htmlFor="cfg-name">Nombre de la tienda *</Label>
                  <Input
                    id="cfg-name"
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-4">
                  <Label htmlFor="cfg-currency">Moneda *</Label>
                  <Input
                    id="cfg-currency"
                    required
                    value={currencySymbol}
                    onChange={(e) => setCurrencySymbol(e.target.value)}
                    className="font-mono"
                    placeholder="S/"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cfg-sub">Bajada / descripción de portada</Label>
                <Input
                  id="cfg-sub"
                  value={storeSubtitle}
                  onChange={(e) => setStoreSubtitle(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cfg-greeting">Saludo inicial del mensaje de WhatsApp *</Label>
                <Textarea
                  id="cfg-greeting"
                  required
                  value={whatsappGreeting}
                  onChange={(e) => setWhatsappGreeting(e.target.value)}
                  className="min-h-[72px]"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cfg-pickup">Dirección referencial para Recojo (opcional)</Label>
                <Input
                  id="cfg-pickup"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="Ej. Av. La Paz 642, Miraflores"
                />
              </div>

              <div className="pt-2">
                <Button type="submit" disabled={mutation.isPending}>
                  <Check className="h-4 w-4" />
                  {mutation.isPending ? 'Guardando...' : 'Guardar configuración'}
                </Button>
              </div>
            </form>

            {/* Security: Change Admin Password */}
            <form
              onSubmit={handlePasswordSubmit}
              className="space-y-4 rounded-lg border border-border bg-card p-6"
            >
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-primary" />
                <h2 className="font-serif text-lg text-foreground">Cambiar contraseña de acceso</h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Usa mínimo 8 caracteres combinando letras y números.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pwd-current">Contraseña actual *</Label>
                  <Input
                    id="pwd-current"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pwd-new">Nueva contraseña *</Label>
                  <Input
                    id="pwd-new"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pwd-confirm">Confirmar nueva *</Label>
                  <Input
                    id="pwd-confirm"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <Button type="submit" variant="outline" disabled={passwordMutation.isPending}>
                  {passwordMutation.isPending ? 'Actualizando...' : 'Actualizar contraseña'}
                </Button>
              </div>
            </form>
          </div>

          {/* Right Live WhatsApp Preview */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-lg border border-border bg-secondary/45 p-5">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <MessageCircle className="h-4 w-4 text-[#1D4B32]" />
                Vista previa en vivo del mensaje recibido
              </div>
              <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                Destino: wa.me/{cleanPrefix}
                {cleanPhone}
              </p>

              <div className="mt-4 rounded-lg border border-[#D4DEC9] bg-[#EFF5EC] p-4 text-[13px] leading-relaxed text-[#1B241E] shadow-sm">
                <p>
                  {whatsappGreeting || 'Hola, deseo realizar el siguiente pedido'} (Pedido{' '}
                  <strong>PN-0042</strong>):
                </p>
                <div className="my-2.5 space-y-1 font-mono text-xs">
                  <p>• 2x Aceite de Orégano (30 ml) — {currencySymbol || 'S/'} 116.00</p>
                  <p>• 1x Miel Cruda Andina (500 g) — {currencySymbol || 'S/'} 36.00</p>
                </div>
                <p className="font-semibold">Total: {currencySymbol || 'S/'} 152.00</p>
                <div className="mt-2.5 border-t border-[#C6D4B8] pt-2 text-xs text-[#3C4B40]">
                  <p>Cliente: Mateo Quispe</p>
                  <p>Entrega: Envío a domicilio</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
