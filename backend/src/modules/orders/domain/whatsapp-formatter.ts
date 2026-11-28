import { DeliveryType } from './entities/order';

export interface WhatsAppFormatterInput {
  countryCode: string;
  whatsappNumber: string;
  greeting: string;
  currencySymbol: string;
  orderCode: string;
  customerName?: string | null;
  deliveryType?: DeliveryType | null;
  items: Array<{
    name: string;
    presentation: string;
    quantity: number;
    subtotal: number;
  }>;
  totalAmount: number;
}

export function formatWhatsAppMessage(params: Omit<WhatsAppFormatterInput, 'countryCode' | 'whatsappNumber'>): string {
  const header = `${params.greeting.trim()} (Pedido *${params.orderCode}*):`;
  const itemLines = params.items.map(
    (item) =>
      `• ${item.quantity}x ${item.name} (${item.presentation}) — ${params.currencySymbol} ${item.subtotal.toFixed(2)}`
  );

  const metaLines: string[] = [];
  if (params.customerName && params.customerName.trim().length > 0) {
    metaLines.push(`Cliente: ${params.customerName.trim()}`);
  }
  if (params.deliveryType === 'ENVIO') {
    metaLines.push('Entrega: Envío a domicilio');
  } else if (params.deliveryType === 'RECOJO') {
    metaLines.push('Entrega: Recojo en tienda');
  }

  return [
    header,
    '',
    ...itemLines,
    '',
    `*Total: ${params.currencySymbol} ${params.totalAmount.toFixed(2)}*`,
    ...(metaLines.length > 0 ? ['', ...metaLines] : []),
  ].join('\n');
}

export function buildWhatsAppCheckoutUrl(params: WhatsAppFormatterInput): string {
  const cleanCountry = params.countryCode.replace(/\D/g, '');
  let cleanNumber = params.whatsappNumber.replace(/\D/g, '');
  if (cleanCountry && cleanNumber.length > 9 && cleanNumber.startsWith(cleanCountry)) {
    cleanNumber = cleanNumber.slice(cleanCountry.length);
  }
  const fullPhone = `${cleanCountry}${cleanNumber}`;
  const text = formatWhatsAppMessage(params);
  return `https://wa.me/${fullPhone}?text=${encodeURIComponent(text)}`;
}
