import os from 'node:os';
import path from 'node:path';
import { createApp } from '../apps/backend/dist/app.js';
import { config, isSupabaseConfigured } from '../apps/backend/dist/config.js';
import { GeminiParserService } from '../apps/backend/dist/services/geminiParser.js';
import { createWhatsAppProvider } from '../apps/backend/dist/services/whatsapp.js';
import { LocalPilotStore } from '../apps/backend/dist/store/localStore.js';
import { SupabaseStore } from '../apps/backend/dist/store/supabaseStore.js';

const useSupabase =
  config.dataStoreMode === 'supabase' ||
  (config.dataStoreMode === 'auto' && isSupabaseConfigured());

// On serverless Vercel, os.tmpdir() (/tmp) is writable while the bundle directory is read-only.
const store = useSupabase
  ? new SupabaseStore()
  : new LocalPilotStore({
      filePath: path.join(os.tmpdir(), 'karobar-pilot-db-v2.json'),
    });

const app = createApp({
  store,
  parser: new GeminiParserService(),
  whatsapp: createWhatsAppProvider(),
});

export default app;
