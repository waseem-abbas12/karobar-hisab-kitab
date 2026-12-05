import { config } from '../config.js';

export interface WhatsAppDispatchResult {
  delivered: boolean;
  provider: 'sandbox' | 'meta_cloud_api';
  to_phone: string;
  message_id: string | null;
  wa_me_link: string;
  preview: string;
}

export interface WhatsAppProvider {
  sendTextMessage(toPhone: string, message: string): Promise<WhatsAppDispatchResult>;
}

function normalizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function buildWaMeLink(phone: string, message: string): string {
  const digits = normalizePhone(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export class SandboxWhatsAppProvider implements WhatsAppProvider {
  async sendTextMessage(toPhone: string, message: string): Promise<WhatsAppDispatchResult> {
    const cleanPhone = normalizePhone(toPhone);
    return {
      delivered: true,
      provider: 'sandbox',
      to_phone: cleanPhone,
      message_id: `sandbox-${Date.now()}`,
      wa_me_link: buildWaMeLink(cleanPhone, message),
      preview: message,
    };
  }
}

export class MetaCloudWhatsAppProvider implements WhatsAppProvider {
  async sendTextMessage(toPhone: string, message: string): Promise<WhatsAppDispatchResult> {
    const cleanPhone = normalizePhone(toPhone);
    const url = `${config.whatsappApiBaseUrl}/${config.whatsappPhoneNumberId}/messages`;

    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.whatsappAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanPhone,
        type: 'text',
        text: {
          preview_url: false,
          body: message,
        },
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Meta WhatsApp API failed (${resp.status}): ${errText}`);
    }

    const data = (await resp.json()) as { messages?: Array<{ id: string }> };
    return {
      delivered: true,
      provider: 'meta_cloud_api',
      to_phone: cleanPhone,
      message_id: data.messages?.[0]?.id ?? null,
      wa_me_link: buildWaMeLink(cleanPhone, message),
      preview: message,
    };
  }
}

export function createWhatsAppProvider(): WhatsAppProvider {
  if (
    config.whatsappProvider === 'meta_cloud_api' &&
    config.whatsappPhoneNumberId &&
    !config.whatsappPhoneNumberId.includes('YOUR_PHONE') &&
    config.whatsappAccessToken &&
    !config.whatsappAccessToken.includes('YOUR_WHATSAPP')
  ) {
    return new MetaCloudWhatsAppProvider();
  }
  return new SandboxWhatsAppProvider();
}
