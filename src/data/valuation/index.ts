import type { MarketCity, PropertyType } from "@/shared/constants";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import type { ValuationEstimate } from "./types";

export type { ValuationEstimate };

export const valuationQueryKeys = {
  all: ["valuation"] as const,
  listing: (listingId: string) => ["valuation", "listing", listingId] as const,
};

function toNullableRupeeString(value: unknown): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const str = String(value).trim();
  return str.length > 0 ? str : null;
}

/**
 * Fetches the demo per-sq-ft valuation estimate for a published listing (ADR-008).
 * Computed server-side over visible-price comparables in the same city and type
 * without ever reading the target listing's own hidden price (I11).
 */
export async function getListingValuationEstimate(
  listingId: string
): Promise<ValuationEstimate> {
  try {
    const trimmedId = listingId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc(
      "get_listing_valuation_estimate",
      { p_listing_id: trimmedId }
    );

    if (error) {
      throw error;
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    const insufficientSample = Boolean(payload.insufficient_sample ?? true);

    return {
      listingId: String(payload.listing_id ?? trimmedId),
      city: payload.city as MarketCity,
      propertyType: payload.property_type as PropertyType,
      scope: "city_and_type",
      sampleCount: Number(payload.sample_count ?? 0),
      minSampleSize: Number(payload.min_sample_size ?? 3),
      insufficientSample,
      avgPricePerSqft: insufficientSample
        ? null
        : toNullableRupeeString(payload.avg_price_per_sqft),
      estimatedRupees: insufficientSample
        ? null
        : toNullableRupeeString(payload.estimated_rupees),
      isDemoEstimate: true,
    };
  } catch (err) {
    throw normalizeError(err);
  }
}
