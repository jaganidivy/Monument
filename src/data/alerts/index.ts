import {
  MARKET_CITIES,
  PROPERTY_TYPES,
  type MarketCity,
  type PropertyType,
} from "@/shared/constants";
import type { Database } from "@/types/database";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import type {
  AppNotification,
  CreateSavedSearchInput,
  SavedSearch,
} from "./types";

export type { AppNotification, CreateSavedSearchInput, SavedSearch };

export const alertsQueryKeys = {
  all: ["alerts"] as const,
  savedSearches: () => ["alerts", "saved-searches"] as const,
  notifications: () => ["alerts", "notifications"] as const,
  unreadCount: () => ["alerts", "unread-count"] as const,
};

type SavedSearchRow = Database["public"]["Tables"]["saved_searches"]["Row"];
type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];

const SAVED_SEARCH_SELECT =
  "id, user_id, label, city, property_type, min_price_rupees, max_price_rupees, min_bedrooms, is_active, last_checked_at, created_at";

const NOTIFICATION_SELECT =
  "id, user_id, saved_search_id, listing_id, title, body, is_read, created_at";

const ALLOWED_CITIES = new Set<string>(MARKET_CITIES);
const ALLOWED_PROPERTY_TYPES = new Set<string>(PROPERTY_TYPES);

function mapRupeeString(value: number | string | null): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return String(value);
}

function mapSavedSearch(row: SavedSearchRow): SavedSearch {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    city: row.city,
    propertyType: row.property_type,
    minPriceRupees: mapRupeeString(row.min_price_rupees),
    maxPriceRupees: mapRupeeString(row.max_price_rupees),
    minBedrooms: row.min_bedrooms,
    isActive: row.is_active,
    lastCheckedAt: row.last_checked_at,
    createdAt: row.created_at,
  };
}

function mapNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    savedSearchId: row.saved_search_id,
    listingId: row.listing_id,
    title: row.title,
    body: row.body,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

function normalizePriceBound(
  raw: string | null | undefined,
  fieldLabel: string
): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new DataError(
      "invalid_input",
      `Enter a valid whole-rupee ${fieldLabel}.`
    );
  }
  if (BigInt(trimmed) <= 0n) {
    throw new DataError(
      "invalid_input",
      `${fieldLabel} must be greater than zero.`
    );
  }
  return trimmed;
}

async function requireAuthenticatedUserId(): Promise<string> {
  const supabase = getSupabaseClient();
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) {
    throw error;
  }

  const userId = session?.user?.id;
  if (!userId) {
    throw new DataError("unauthorized");
  }
  return userId;
}

export async function listMySavedSearches(): Promise<SavedSearch[]> {
  try {
    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("saved_searches")
      .select(SAVED_SEARCH_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []).map(mapSavedSearch);
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function createSavedSearch(
  input: CreateSavedSearchInput
): Promise<SavedSearch> {
  try {
    const userId = await requireAuthenticatedUserId();
    const label = input.label.trim();
    if (label.length < 2 || label.length > 120) {
      throw new DataError(
        "invalid_input",
        "Alert label must be between 2 and 120 characters."
      );
    }

    let city: MarketCity | null = null;
    if (input.city !== null && input.city !== undefined) {
      if (!ALLOWED_CITIES.has(input.city)) {
        throw new DataError("invalid_input", "Select a supported market city.");
      }
      city = input.city;
    }

    let propertyType: PropertyType | null = null;
    if (input.propertyType !== null && input.propertyType !== undefined) {
      if (!ALLOWED_PROPERTY_TYPES.has(input.propertyType)) {
        throw new DataError("invalid_input", "Select a valid property type.");
      }
      propertyType = input.propertyType;
    }

    const minPriceRupees = normalizePriceBound(
      input.minPriceRupees,
      "minimum price"
    );
    const maxPriceRupees = normalizePriceBound(
      input.maxPriceRupees,
      "maximum price"
    );

    if (
      minPriceRupees !== null &&
      maxPriceRupees !== null &&
      BigInt(minPriceRupees) > BigInt(maxPriceRupees)
    ) {
      throw new DataError(
        "invalid_input",
        "Minimum price cannot exceed maximum price."
      );
    }

    let minBedrooms: number | null = null;
    if (input.minBedrooms !== null && input.minBedrooms !== undefined) {
      if (
        !Number.isInteger(input.minBedrooms) ||
        input.minBedrooms < 0 ||
        input.minBedrooms > 30
      ) {
        throw new DataError(
          "invalid_input",
          "Minimum bedrooms must be between 0 and 30."
        );
      }
      minBedrooms = input.minBedrooms;
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("saved_searches")
      .insert({
        user_id: userId,
        label,
        city,
        property_type: propertyType,
        min_price_rupees: minPriceRupees,
        max_price_rupees: maxPriceRupees,
        min_bedrooms: minBedrooms,
        is_active: input.isActive ?? true,
      })
      .select(SAVED_SEARCH_SELECT)
      .single();

    if (error) {
      throw error;
    }

    return mapSavedSearch(data);
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function toggleSavedSearch(
  id: string,
  isActive: boolean
): Promise<SavedSearch> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("saved_searches")
      .update({ is_active: isActive })
      .eq("id", trimmedId)
      .eq("user_id", userId)
      .select(SAVED_SEARCH_SELECT)
      .single();

    if (error) {
      throw error;
    }

    return mapSavedSearch(data);
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function deleteSavedSearch(id: string): Promise<void> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { error } = await supabase
      .from("saved_searches")
      .delete()
      .eq("id", trimmedId)
      .eq("user_id", userId);

    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function checkSavedSearchAlerts(): Promise<number> {
  try {
    await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase.rpc("check_saved_search_alerts");

    if (error) {
      throw error;
    }

    return Number(data ?? 0);
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function listMyNotifications(): Promise<AppNotification[]> {
  try {
    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("notifications")
      .select(NOTIFICATION_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []).map(mapNotification);
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function countUnreadNotifications(): Promise<number> {
  try {
    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { count, error } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_read", false);

    if (error) {
      throw error;
    }

    return count ?? 0;
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", trimmedId)
      .eq("user_id", userId);

    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  try {
    await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { error } = await supabase.rpc("mark_all_notifications_read");

    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeError(err);
  }
}
