import path from 'node:path';
import { createApp } from './app.js';
import { config, isSupabaseConfigured } from './config.js';
import { GeminiParserService } from './services/geminiParser.js';
import { createWhatsAppProvider } from './services/whatsapp.js';
import { LocalPilotStore } from './store/localStore.js';
import { SupabaseStore } from './store/supabaseStore.js';

const useSupabase =
  config.dataStoreMode === 'supabase' ||
  (config.dataStoreMode === 'auto' && isSupabaseConfigured());

const store = useSupabase
  ? new SupabaseStore()
  : new LocalPilotStore({
      filePath: path.resolve(process.cwd(), 'data/pilot-db.json'),
    });

const app = createApp({
  store,
  parser: new GeminiParserService(),
  whatsapp: createWhatsAppProvider(),
});

app.listen(config.port, () => {
  console.log(
    `[karobar-backend] listening on http://localhost:${config.port} (store=${useSupabase ? 'supabase' : 'local-pilot'})`,
  );
});
