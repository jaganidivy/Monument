import type { Database, Json } from "@/types/database";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import { LISTING_PHOTOS_BUCKET } from "../listings";
import type {
  BuyerInquiry,
  SubmitInquiryInput,
  SubmitInquiryResult,
} from "./types";

export type {
  BuyerInquiry,
  SubmitInquiryInput,
  SubmitInquiryResult,
} from "./types";

export const inquiriesQueryKeys = {
  all: ["inquiries"] as const,
  mine: () => ["inquiries", "mine"] as const,
};

type BuyerInquiryRow =
  Database["public"]["Functions"]["list_my_inquiries_with_listing"]["Returns"][number];

function normalizeInquiryError(err: unknown): DataError {
  if (typeof err === "object" && err !== null) {
    const raw = err as { code?: unknown; message?: unknown };
    const message = typeof raw.message === "string" ? raw.message : "";
    if (raw.code === "28000" || message === "unauthorized") {
      return new DataError("unauthorized");
    }
    if (raw.code === "P0002" || message === "not_found") {
      return new DataError("not_found");
    }
    if (message === "forbidden") {
      return new DataError("forbidden");
    }
    if (message === "invalid_input") {
      return new DataError("invalid_input");
    }
  }
  return normalizeError(err);
}

function resolveThumbUrl(thumbPath: string | null): string | null {
  if (!thumbPath) {
    return null;
  }
  const supabase = getSupabaseClient();
  return supabase.storage.from(LISTING_PHOTOS_BUCKET).getPublicUrl(thumbPath)
    .data.publicUrl;
}

function mapBuyerInquiry(row: BuyerInquiryRow): BuyerInquiry {
  const thumbUrl = resolveThumbUrl(row.listing_cover_thumb_path);
  return {
    id: row.id,
    listingId: row.listing_id,
    listingTitle: row.listing_title,
    listingCity: row.listing_city,
    listingLocality: row.listing_locality,
    agencyName: row.listing_agency_name,
    listingCoverThumbPath: row.listing_cover_thumb_path,
    listingCoverThumbUrl: thumbUrl,
    listingThumbUrl: thumbUrl,
    message: row.message,
    buyerEmailVerified: row.buyer_email_verified,
    isDuplicate: row.is_duplicate,
    createdAt: row.created_at,
  };
}

function parseSubmitInquiryResult(payload: Json): SubmitInquiryResult {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new DataError("unknown");
  }

  const inquiryId =
    typeof payload.inquiry_id === "string" ? payload.inquiry_id : "";
  if (!inquiryId) {
    throw new DataError("unknown");
  }

  return {
    inquiryId,
    isDuplicate: payload.is_duplicate === true,
    isEmailVerified: payload.is_email_verified === true,
  };
}

export async function listMyInquiries(): Promise<BuyerInquiry[]> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("list_my_inquiries_with_listing");

    if (error) {
      throw error;
    }

    return (data ?? []).map(mapBuyerInquiry);
  } catch (err) {
    throw normalizeInquiryError(err);
  }
}

export async function submitInquiry(
  input: SubmitInquiryInput
): Promise<SubmitInquiryResult> {
  try {
    const listingId = input.listingId.trim();
    const message = input.message.trim();

    if (!listingId || message.length < 10 || message.length > 2000) {
      throw new DataError(
        "invalid_input",
        "Write an inquiry message between 10 and 2,000 characters."
      );
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("submit_inquiry", {
      p_listing_id: listingId,
      p_message: message,
    });

    if (error) {
      throw error;
    }

    return parseSubmitInquiryResult(data);
  } catch (err) {
    throw normalizeInquiryError(err);
  }
}
