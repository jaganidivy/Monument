import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import type { AgentListingStat } from "./types";

export type { AgentListingStat };

export const statsQueryKeys = {
  all: ["stats"] as const,
  agentListings: () => ["stats", "agent-listings"] as const,
};

export async function recordListingView(listingId: string): Promise<void> {
  try {
    const trimmedId = listingId.trim();
    if (!trimmedId) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase.rpc("record_listing_view", {
      p_listing_id: trimmedId,
    });

    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function getAgentListingStats(): Promise<AgentListingStat[]> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("get_agent_listing_stats");

    if (error) {
      throw error;
    }

    return (data ?? []).map((row) => ({
      listingId: row.listing_id,
      title: row.title,
      city: row.city,
      locality: row.locality,
      status: row.status,
      viewsCount: Number(row.views_count ?? 0),
      savesCount: Number(row.saves_count ?? 0),
      leadsCount: Number(row.leads_count ?? 0),
      billableLeadsCount: Number(row.billable_leads_count ?? 0),
      unpaidLeadsCount: Number(row.unpaid_leads_count ?? 0),
    }));
  } catch (err) {
    throw normalizeError(err);
  }
}
