import type { MarketCity, PropertyType } from "@/shared/constants";
import type { Database, Json } from "@/types/database";

import type { AgentStatus } from "../auth/types";
import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import { mapListingPhoto } from "../listings";
import type { ListingStatus } from "../listings/types";
import type {
  AdminAgentReviewItem,
  AdminListingReviewItem,
  AdminOverviewTotals,
} from "./types";

export type {
  AdminAgentReviewItem,
  AdminListingReviewItem,
  AdminOverviewTotals,
} from "./types";

export const adminQueryKeys = {
  all: ["admin"] as const,
  totals: () => ["admin", "totals"] as const,
  pendingAgents: () => ["admin", "pending-agents"] as const,
  pendingListings: () => ["admin", "pending-listings"] as const,
  agentDetail: (id: string) => ["admin", "agent", id] as const,
  listingDetail: (id: string) => ["admin", "listing", id] as const,
};

type ListingPhotoRow = Database["public"]["Tables"]["listing_photos"]["Row"];

type AgencySummaryRow = {
  name: string;
  city: MarketCity;
  rera_number: string | null;
};

type ProfileSummaryRow = {
  display_name: string | null;
  email: string | null;
};

type AgentProfileJoinRow = {
  id: string;
  user_id: string;
  agency_id: string;
  status: AgentStatus;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  agency: AgencySummaryRow | AgencySummaryRow[] | null;
  profile: ProfileSummaryRow | ProfileSummaryRow[] | null;
};

type ListingAgentProfileJoinRow = {
  agency:
    | { name: string; rera_number: string | null }
    | { name: string; rera_number: string | null }[]
    | null;
};

type ListingJoinRow = {
  id: string;
  agent_id: string;
  title: string;
  description: string;
  city: MarketCity;
  locality: string;
  property_type: PropertyType;
  price_rupees: number | string | null;
  price_hidden: boolean;
  area_sqft: number;
  bedrooms: number;
  bathrooms: number;
  latitude: number | null;
  longitude: number | null;
  features: string[];
  status: ListingStatus;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  listing_photos: ListingPhotoRow[] | null;
  agent:
    | {
        display_name: string | null;
        agent_profiles?:
          | ListingAgentProfileJoinRow
          | ListingAgentProfileJoinRow[]
          | null;
      }
    | {
        display_name: string | null;
        agent_profiles?:
          | ListingAgentProfileJoinRow
          | ListingAgentProfileJoinRow[]
          | null;
      }[]
    | null;
};

const ADMIN_AGENT_SELECT =
  "id, user_id, agency_id, status, review_note, reviewed_by, reviewed_at, created_at, updated_at, agency:agencies(name, city, rera_number), profile:profiles!agent_profiles_user_id_fkey(display_name, email)";

const ADMIN_LISTING_SELECT =
  "id, agent_id, title, description, city, locality, property_type, price_rupees, price_hidden, area_sqft, bedrooms, bathrooms, latitude, longitude, features, status, review_note, reviewed_by, reviewed_at, created_at, updated_at, listing_photos(id, listing_id, agent_id, storage_path, thumb_path, position, created_at), agent:profiles!listings_agent_id_fkey(display_name, agent_profiles:agent_profiles!agent_profiles_user_id_fkey(agency:agencies(name, rera_number)))";

function normalizeAdminError(err: unknown): DataError {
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

function firstOrNull<T>(value: T | T[] | null | undefined): T | null {
  if (!value) {
    return null;
  }
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapAdminAgentRow(row: AgentProfileJoinRow): AdminAgentReviewItem {
  const agency = firstOrNull(row.agency);
  const profile = firstOrNull(row.profile);

  return {
    id: row.id,
    userId: row.user_id,
    agencyId: row.agency_id,
    agencyName: agency?.name ?? "Unknown Agency",
    city: agency?.city ?? "Mumbai",
    reraNumber: agency?.rera_number ?? null,
    agentDisplayName: profile?.display_name ?? null,
    agentEmail: profile?.email ?? null,
    status: row.status,
    reviewNote: row.review_note,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAdminListingRow(row: ListingJoinRow): AdminListingReviewItem {
  const agent = firstOrNull(row.agent);
  const agentProfile = firstOrNull(agent?.agent_profiles);
  const agency = firstOrNull(agentProfile?.agency);

  const photos = [...(row.listing_photos ?? [])]
    .sort((a, b) => {
      if (a.position !== b.position) {
        return a.position - b.position;
      }
      if (a.created_at !== b.created_at) {
        return a.created_at.localeCompare(b.created_at);
      }
      return a.id.localeCompare(b.id);
    })
    .map(mapListingPhoto);

  return {
    id: row.id,
    agentId: row.agent_id,
    agentDisplayName: agent?.display_name ?? null,
    agencyName: agency?.name ?? null,
    agencyReraNumber: agency?.rera_number ?? null,
    title: row.title,
    description: row.description,
    city: row.city,
    locality: row.locality,
    propertyType: row.property_type,
    priceRupees:
      row.price_rupees === null || row.price_rupees === undefined
        ? null
        : String(row.price_rupees),
    priceHidden: row.price_hidden,
    areaSqft: row.area_sqft,
    bedrooms: row.bedrooms,
    bathrooms: row.bathrooms,
    latitude: row.latitude,
    longitude: row.longitude,
    features: row.features ?? [],
    status: row.status,
    reviewNote: row.review_note,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    photos,
  };
}

function parseTotalsJson(payload: Json): AdminOverviewTotals {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new DataError("unknown");
  }

  const readCount = (value: Json | undefined): number =>
    typeof value === "number" && Number.isFinite(value) ? value : 0;

  return {
    pendingAgents: readCount(payload.pending_agents),
    pendingListings: readCount(payload.pending_listings),
    publishedListings: readCount(payload.published_listings),
    approvedAgents: readCount(payload.approved_agents),
    totalLeads: readCount(payload.total_leads),
  };
}

export async function getAdminOverviewTotals(): Promise<AdminOverviewTotals> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("get_admin_overview_totals");
    if (error) {
      throw error;
    }
    return parseTotalsJson(data);
  } catch (err) {
    throw normalizeAdminError(err);
  }
}

export async function listPendingAgents(): Promise<AdminAgentReviewItem[]> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("agent_profiles")
      .select(ADMIN_AGENT_SELECT)
      .eq("status", "pending")
      .order("created_at", { ascending: true });

    if (error) {
      throw error;
    }

    return ((data ?? []) as unknown as AgentProfileJoinRow[]).map(
      mapAdminAgentRow
    );
  } catch (err) {
    throw normalizeAdminError(err);
  }
}

export async function getAdminAgentById(
  id: string
): Promise<AdminAgentReviewItem> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("agent_profiles")
      .select(ADMIN_AGENT_SELECT)
      .eq("id", trimmedId)
      .single();

    if (error) {
      throw error;
    }

    return mapAdminAgentRow(data as unknown as AgentProfileJoinRow);
  } catch (err) {
    throw normalizeAdminError(err);
  }
}

export async function approveAgent(
  agentProfileId: string,
  note?: string
): Promise<void> {
  try {
    const trimmedId = agentProfileId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase.rpc("approve_agent", {
      p_agent_profile_id: trimmedId,
      p_note: note?.trim() || null,
    });

    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeAdminError(err);
  }
}

export async function rejectAgent(
  agentProfileId: string,
  note?: string
): Promise<void> {
  try {
    const trimmedId = agentProfileId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase.rpc("reject_agent", {
      p_agent_profile_id: trimmedId,
      p_note: note?.trim() || null,
    });

    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeAdminError(err);
  }
}

export async function listPendingListings(): Promise<AdminListingReviewItem[]> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("listings")
      .select(ADMIN_LISTING_SELECT)
      .eq("status", "pending_review")
      .order("updated_at", { ascending: true });

    if (error) {
      throw error;
    }

    return ((data ?? []) as unknown as ListingJoinRow[]).map(
      mapAdminListingRow
    );
  } catch (err) {
    throw normalizeAdminError(err);
  }
}

export async function getAdminListingById(
  id: string
): Promise<AdminListingReviewItem> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("listings")
      .select(ADMIN_LISTING_SELECT)
      .eq("id", trimmedId)
      .single();

    if (error) {
      throw error;
    }

    return mapAdminListingRow(data as unknown as ListingJoinRow);
  } catch (err) {
    throw normalizeAdminError(err);
  }
}

export async function reviewListing(
  listingId: string,
  decision: "published" | "rejected",
  note?: string
): Promise<void> {
  try {
    const trimmedId = listingId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase.rpc("review_listing", {
      p_listing_id: trimmedId,
      p_decision: decision,
      p_note: note?.trim() || null,
    });

    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeAdminError(err);
  }
}
