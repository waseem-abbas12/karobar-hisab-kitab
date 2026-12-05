import dotenv from 'dotenv';

dotenv.config({ path: '../../.env' });
dotenv.config();

export const config = {
  port: Number(process.env.PORT ?? 4000),
  dataStoreMode: (process.env.DATA_STORE_MODE ?? 'auto') as 'auto' | 'local' | 'supabase',
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY ?? '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  supabaseReceiptsBucket: process.env.SUPABASE_RECEIPTS_BUCKET ?? 'parchi-receipts',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiVisionModel: process.env.GEMINI_VISION_MODEL || 'gemini-4-hydrogen',
  whatsappProvider: (process.env.WHATSAPP_PROVIDER ?? 'sandbox') as 'sandbox' | 'meta_cloud_api',
  whatsappApiBaseUrl: process.env.WHATSAPP_API_BASE_URL ?? 'https://graph.facebook.com/v21.0',
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID ?? '',
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN ?? '',
  superAdminWhatsappPhone: process.env.SUPER_ADMIN_WHATSAPP_PHONE ?? '923001234567',
  cronSecret: process.env.CRON_SECRET ?? '',
};

export function isSupabaseConfigured(): boolean {
  return Boolean(
    config.supabaseUrl &&
      !config.supabaseUrl.includes('YOUR_PROJECT_REF') &&
      config.supabaseServiceRoleKey &&
      !config.supabaseServiceRoleKey.includes('YOUR_SUPABASE'),
  );
}
