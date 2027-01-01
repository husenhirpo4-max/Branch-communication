import { createClient } from '@supabase/supabase-js';

const globalCfg =
  typeof globalThis !== 'undefined' ? globalThis.__SUPABASE_CONFIG__ || {} : {};

const url = String(
  import.meta.env?.VITE_SUPABASE_URL ||
    globalCfg.url ||
    ''
).trim();

const anonKey = String(
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
    import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
    globalCfg.anonKey ||
    ''
).trim();

function buildClient(targetUrl, targetKey) {
  if (!targetUrl || !targetKey) return null;
  return createClient(targetUrl, targetKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export let supabase = buildClient(url, anonKey);

export function getSupabaseConfigStatus() {
  return {
    initialized: Boolean(supabase),
    hasUrl: Boolean(url),
    hasAnonKey: Boolean(anonKey),
  };
}
