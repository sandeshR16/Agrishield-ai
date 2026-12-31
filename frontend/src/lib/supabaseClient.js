import { createClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabasePublishableKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || ""
).trim();

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
)
  .trim()
  .replace(/\/+$/, "");

const isPlaceholderUrl =
  !supabaseUrl ||
  supabaseUrl.includes("your-project-ref") ||
  !/^https?:\/\//.test(supabaseUrl);

const isPlaceholderKey =
  !supabasePublishableKey ||
  supabasePublishableKey.includes("your-supabase-publishable-key");

export const isSupabaseConfigured = !isPlaceholderUrl && !isPlaceholderKey;

// Always instantiate a client so imports stay safe even while placeholders are set.
// Network calls are skipped by the UI whenever `isSupabaseConfigured` is false.
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : "https://placeholder.supabase.co",
  isSupabaseConfigured ? supabasePublishableKey : "placeholder-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);
