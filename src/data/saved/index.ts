import type { Database } from "@/types/database";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import { LISTING_PHOTOS_BUCKET } from "../listings";
import type { PublicListingSummary } from "../search/types";
import type { SavedListingItem } from "./types";

export type { PublicListingSummary, SavedListingItem };

export const savedQueryKeys = {
  all: ["saved"] as const,
  ids: () => ["saved", "ids"] as const,
  list: () => ["saved", "list"] as const,
};

type PublicListingRow = Database["public"]["Views"]["listings_public"]["Row"];

type PublicListingSummaryRow = Pick<
  PublicListingRow,
  | "id"
  | "title"
  | "city"
  | "locality"
  | "property_type"
  | "price_rupees"
  | "price_hidden"
  | "area_sqft"
  | "bedrooms"
  | "bathrooms"
  | "cover_thumb_path"
  | "cover_photo_path"
  | "photo_count"
  | "agency_name"
  | "created_at"
>;

const SUMMARY_SELECT =
  "id, title, city, locality, property_type, price_rupees, price_hidden, area_sqft, bedrooms, bathrooms, cover_thumb_path, cover_photo_path, photo_count, agency_name, created_at";

function resolvePublicPhotoUrl(storagePath: string | null): string | null {
  if (!storagePath) {
    return null;
  }
  const supabase = getSupabaseClient();
  return supabase.storage.from(LISTING_PHOTOS_BUCKET).getPublicUrl(storagePath)
    .data.publicUrl;
}

function mapListingPrice(
  priceRupees: number | string | null,
  priceHidden: boolean
): string | null {
  // Defense-in-depth mirror of listings_public view masking (I11).
  if (priceHidden || priceRupees === null || priceRupees === undefined) {
    return null;
  }
  return String(priceRupees);
}

function mapPublicListingSummary(
  row: PublicListingSummaryRow
): PublicListingSummary {
  return {
    id: row.id,
    title: row.title,
    city: row.city,
    locality: row.locality,
    propertyType: row.property_type,
    priceRupees: mapListingPrice(row.price_rupees, row.price_hidden),
    priceHidden: row.price_hidden,
    areaSqft: row.area_sqft,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    coverThumbUrl: resolvePublicPhotoUrl(row.cover_thumb_path),
    coverPhotoUrl: resolvePublicPhotoUrl(row.cover_photo_path),
    photoCount: row.photo_count,
    agencyName: row.agency_name ?? null,
    createdAt: row.created_at,
  };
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

export async function listSavedListingIds(): Promise<string[]> {
  try {
    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("saved_listings")
      .select("listing_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => row.listing_id);
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Fetches saved homes exclusively through `listings_public` so hidden prices
 * stay masked (I11) and unpublished/unapproved listings never leak (I5).
 */
export async function listSavedListings(): Promise<SavedListingItem[]> {
  try {
    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data: savedRows, error: savedError } = await supabase
      .from("saved_listings")
      .select("listing_id, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (savedError) {
      throw savedError;
    }

    if (!savedRows || savedRows.length === 0) {
      return [];
    }

    const listingIds = savedRows.map((row) => row.listing_id);

    const { data: listingRows, error: listingsError } = await supabase
      .from("listings_public")
      .select(SUMMARY_SELECT)
      .in("id", listingIds);

    if (listingsError) {
      throw listingsError;
    }

    const listingsById = new Map<string, PublicListingSummary>();
    for (const row of (listingRows ?? []) as unknown as PublicListingSummaryRow[]) {
      listingsById.set(row.id, mapPublicListingSummary(row));
    }

    const results: SavedListingItem[] = [];
    for (const row of savedRows) {
      const listing = listingsById.get(row.listing_id);
      if (listing) {
        results.push({
          listingId: row.listing_id,
          savedAt: row.created_at,
          listing,
        });
      }
    }

    return results;
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function toggleSavedListing(
  listingId: string,
  shouldSave: boolean
): Promise<boolean> {
  try {
    const trimmedId = listingId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const userId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    if (shouldSave) {
      const { error } = await supabase.from("saved_listings").insert({
        user_id: userId,
        listing_id: trimmedId,
      });

      if (error) {
        // Treat already-saved conflict idempotently.
        if (error.code === "23505") {
          return true;
        }
        throw error;
      }

      return true;
    }

    const { error } = await supabase
      .from("saved_listings")
      .delete()
      .eq("user_id", userId)
      .eq("listing_id", trimmedId);

    if (error) {
      throw error;
    }

    return false;
  } catch (err) {
    throw normalizeError(err);
  }
}
