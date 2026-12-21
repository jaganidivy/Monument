import "expo-sqlite/localStorage/install";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, type AppStateStatus } from "react-native";

import type { Database } from "@/types/database";

import { DataError } from "./errors";

type TypedSupabaseClient = SupabaseClient<Database>;

let cachedClient: TypedSupabaseClient | null = null;
let appStateSubscriptionRegistered = false;

function readPublicEnv() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const publishableKey =
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";
  return { url, publishableKey };
}

export function isSupabaseConfigured(): boolean {
  const { url, publishableKey } = readPublicEnv();
  return url.length > 0 && publishableKey.length > 0;
}

function registerAutoRefreshSync(client: TypedSupabaseClient): void {
  if (appStateSubscriptionRegistered) {
    return;
  }
  appStateSubscriptionRegistered = true;

  AppState.addEventListener("change", (nextState: AppStateStatus) => {
    if (nextState === "active") {
      client.auth.startAutoRefresh();
    } else {
      client.auth.stopAutoRefresh();
    }
  });
}

/**
 * Sole Supabase client factory for the entire app (architecture.md I3).
 * Never import `@supabase/supabase-js` or this module outside `src/data/**`.
 * Uses only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (I2).
 */
export function getSupabaseClient(): TypedSupabaseClient {
  if (cachedClient) {
    return cachedClient;
  }

  const { url, publishableKey } = readPublicEnv();
  if (!url || !publishableKey) {
    throw new DataError(
      "config_missing",
      "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env."
    );
  }

  const client = createClient<Database>(url, publishableKey, {
    auth: {
      storage: globalThis.localStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  registerAutoRefreshSync(client);
  cachedClient = client;
  return client;
}
