import { createClient } from '@supabase/supabase-js';

// Pre-configured Supabase configurations provided by the user
export const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://ggrvfyrirplyehgxeynl.supabase.co';
export const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable_BDPEF9U8TPfBu47E4yEEJw_qJawnnjY';

// Singleton pattern to fully eliminate "Multiple GoTrueClient instances" warnings
if (!globalThis.__supabaseInstance) {
  globalThis.__supabaseInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}
export const supabase = globalThis.__supabaseInstance;

let adminRegClient = null;

/**
 * Creates/Retrieves a secondary, sessioneless Supabase client specifically for registering other users
 * from the Admin Dashboard without overriding or destroying the current Admin's authentication session.
 * Standardizes client instantiation in a Singleton structure.
 */
export function createAdminRegistrationClient() {
  if (!adminRegClient) {
    adminRegClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
  }
  return adminRegClient;
}

