import type { Database } from "@/types/database";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import type { LeadRecord, LeadStatus } from "./types";

export type {
  LeadBillingStatus,
  LeadKind,
  LeadRecord,
  LeadStatus,
} from "./types";

export const leadsQueryKeys = {
  all: ["leads"] as const,
  mine: () => ["leads", "mine"] as const,
  detail: (id: string) => ["leads", "detail", id] as const,
  adminAll: () => ["leads", "admin"] as const,
};

type LeadRow = Database["public"]["Tables"]["leads"]["Row"];

type AgentAgencyJoinRow = {
  agency: { name: string } | { name: string }[] | null;
};

type LeadWithAgentJoinRow = LeadRow & {
  agent?:
    | {
        display_name: string | null;
        agent_profiles?: AgentAgencyJoinRow | AgentAgencyJoinRow[] | null;
      }
    | {
        display_name: string | null;
        agent_profiles?: AgentAgencyJoinRow | AgentAgencyJoinRow[] | null;
      }[]
    | null;
};

const LEAD_SELECT =
  "id, kind, inquiry_id, owner_request_id, agent_id, listing_id, sender_id, sender_display_name, city, locality, listing_title, message, is_email_verified, is_duplicate, is_billable, billing_status, credits_charged, status, created_at";

const ADMIN_LEAD_SELECT =
  "id, kind, inquiry_id, owner_request_id, agent_id, listing_id, sender_id, sender_display_name, city, locality, listing_title, message, is_email_verified, is_duplicate, is_billable, billing_status, credits_charged, status, created_at, agent:profiles!leads_agent_id_fkey(display_name, agent_profiles:agent_profiles!agent_profiles_user_id_fkey(agency:agencies(name)))";

function normalizeLeadError(err: unknown): DataError {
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

function mapLeadRecord(row: LeadWithAgentJoinRow): LeadRecord {
  const agent = firstOrNull(row.agent);
  const agentProfile = firstOrNull(agent?.agent_profiles);
  const agency = firstOrNull(agentProfile?.agency);

  return {
    id: row.id,
    kind: row.kind,
    inquiryId: row.inquiry_id,
    ownerRequestId: row.owner_request_id,
    agentId: row.agent_id,
    agentDisplayName: agent?.display_name ?? null,
    agencyName: agency?.name ?? null,
    listingId: row.listing_id,
    senderId: row.sender_id,
    senderDisplayName: row.sender_display_name,
    city: row.city,
    locality: row.locality,
    listingTitle: row.listing_title,
    message: row.message,
    isEmailVerified: row.is_email_verified,
    isDuplicate: row.is_duplicate,
    isBillable: row.is_billable,
    billingStatus: row.billing_status,
    creditsCharged: row.credits_charged,
    status: row.status,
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

export async function listMyLeads(): Promise<LeadRecord[]> {
  try {
    const agentId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("leads")
      .select(LEAD_SELECT)
      .eq("agent_id", agentId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []).map(mapLeadRecord);
  } catch (err) {
    throw normalizeLeadError(err);
  }
}

export async function getMyLeadById(id: string): Promise<LeadRecord> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const agentId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("leads")
      .select(LEAD_SELECT)
      .eq("id", trimmedId)
      .eq("agent_id", agentId)
      .single();

    if (error) {
      throw error;
    }

    return mapLeadRecord(data);
  } catch (err) {
    throw normalizeLeadError(err);
  }
}

export async function updateLeadStatus(
  id: string,
  status: LeadStatus
): Promise<void> {
  try {
    const trimmedId = id.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase.rpc("update_lead_status", {
      p_lead_id: trimmedId,
      p_status: status,
    });

    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeLeadError(err);
  }
}

export async function listAllLeadsForAdmin(): Promise<LeadRecord[]> {
  try {
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("leads")
      .select(ADMIN_LEAD_SELECT)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return ((data ?? []) as unknown as LeadWithAgentJoinRow[]).map(
      mapLeadRecord
    );
  } catch (err) {
    throw normalizeLeadError(err);
  }
}
