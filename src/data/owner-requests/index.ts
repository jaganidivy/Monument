import type { Database, Json } from "@/types/database";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import type {
  OwnerRequest,
  SubmitOwnerRequestInput,
  SubmitOwnerRequestResult,
} from "./types";

export type {
  OwnerRequest,
  SubmitOwnerRequestInput,
  SubmitOwnerRequestResult,
} from "./types";

export const ownerRequestsQueryKeys = {
  all: ["owner-requests"] as const,
  mine: () => ["owner-requests", "mine"] as const,
};

type OwnerRequestRow = Database["public"]["Tables"]["owner_requests"]["Row"];

const OWNER_REQUEST_SELECT =
  "id, owner_id, city, locality, property_type, estimated_price_rupees, area_sqft, bedrooms, bathrooms, description, owner_email_verified, matched_agents_count, created_at";

function normalizeOwnerRequestError(err: unknown): DataError {
  if (typeof err === "object" && err !== null) {
    const raw = err as { code?: unknown; message?: unknown };
    const message = typeof raw.message === "string" ? raw.message : "";
    if (raw.code === "28000" || message === "unauthorized") {
      return new DataError("unauthorized");
    }
    if (message === "forbidden") {
      return new DataError("forbidden");
    }
    if (raw.code === "P0002" || message === "not_found") {
      return new DataError("not_found");
    }
    if (message === "invalid_input") {
      return new DataError("invalid_input");
    }
  }
  return normalizeError(err);
}

function normalizePriceInput(value?: string | null): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (!/^\d+$/.test(trimmed)) {
    throw new DataError(
      "invalid_input",
      "Enter a valid estimated price in whole rupees."
    );
  }
  if (BigInt(trimmed) <= 0n) {
    throw new DataError(
      "invalid_input",
      "Estimated price must be greater than zero."
    );
  }
  return trimmed;
}

function mapOwnerRequest(row: OwnerRequestRow): OwnerRequest {
  return {
    id: row.id,
    ownerId: row.owner_id,
    city: row.city,
    locality: row.locality,
    propertyType: row.property_type,
    estimatedPriceRupees:
      row.estimated_price_rupees === null ||
      row.estimated_price_rupees === undefined
        ? null
        : String(row.estimated_price_rupees),
    areaSqft: row.area_sqft,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    description: row.description,
    ownerEmailVerified: row.owner_email_verified,
    matchedAgentsCount: row.matched_agents_count,
    createdAt: row.created_at,
  };
}

function parseSubmitOwnerRequestResult(payload: Json): SubmitOwnerRequestResult {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new DataError("unknown");
  }

  const requestId =
    typeof payload.request_id === "string" ? payload.request_id : "";
  if (!requestId) {
    throw new DataError("unknown");
  }

  const matchedAgentsCount =
    typeof payload.matched_agents_count === "number" &&
    Number.isFinite(payload.matched_agents_count)
      ? payload.matched_agents_count
      : 0;

  return {
    requestId,
    matchedAgentsCount,
    ownerEmailVerified: payload.owner_email_verified === true,
  };
}

export async function listMyOwnerRequests(): Promise<OwnerRequest[]> {
  try {
    const supabase = getSupabaseClient();
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      throw sessionError;
    }

    const ownerId = session?.user?.id;
    if (!ownerId) {
      throw new DataError("unauthorized");
    }

    const { data, error } = await supabase
      .from("owner_requests")
      .select(OWNER_REQUEST_SELECT)
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []).map(mapOwnerRequest);
  } catch (err) {
    throw normalizeOwnerRequestError(err);
  }
}

export async function submitOwnerRequest(
  input: SubmitOwnerRequestInput
): Promise<SubmitOwnerRequestResult> {
  try {
    const locality = input.locality.trim();
    const description = input.description.trim();
    const estimatedPriceRupees = normalizePriceInput(input.estimatedPriceRupees);

    if (
      locality.length < 2 ||
      locality.length > 120 ||
      !Number.isInteger(input.areaSqft) ||
      input.areaSqft <= 0 ||
      !Number.isInteger(input.bedrooms) ||
      input.bedrooms < 0 ||
      input.bedrooms > 30 ||
      !Number.isInteger(input.bathrooms) ||
      input.bathrooms < 0 ||
      input.bathrooms > 40 ||
      description.length < 10 ||
      description.length > 3000
    ) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("submit_owner_request", {
      p_city: input.city,
      p_locality: locality,
      p_property_type: input.propertyType,
      p_area_sqft: input.areaSqft,
      p_bedrooms: input.bedrooms,
      p_bathrooms: input.bathrooms,
      p_description: description,
      p_estimated_price_rupees: estimatedPriceRupees,
    });

    if (error) {
      throw error;
    }

    return parseSubmitOwnerRequestResult(data);
  } catch (err) {
    throw normalizeOwnerRequestError(err);
  }
}
