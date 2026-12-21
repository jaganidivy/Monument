import type { Database } from "@/types/database";

import { getSupabaseClient } from "../client";
import { DataError, normalizeError } from "../errors";
import type {
  DemoTopUpAmount,
  DemoTopUpResult,
  WalletEntry,
  WalletSummary,
} from "./types";

export type {
  DemoTopUpAmount,
  DemoTopUpResult,
  WalletEntry,
  WalletEntryType,
  WalletSummary,
} from "./types";

export const walletQueryKeys = {
  all: ["wallet"] as const,
  summary: () => ["wallet", "summary"] as const,
  entries: () => ["wallet", "entries"] as const,
};

type WalletEntryRow = Database["public"]["Tables"]["wallet_entries"]["Row"];

const WALLET_ENTRY_SELECT =
  "id, agent_id, lead_id, entry_type, amount, note, created_by, created_at";

const ALLOWED_TOP_UP_AMOUNTS = new Set<number>([25, 50, 100]);

function mapWalletEntry(row: WalletEntryRow): WalletEntry {
  return {
    id: row.id,
    agentId: row.agent_id,
    leadId: row.lead_id,
    entryType: row.entry_type,
    amount: row.amount,
    note: row.note,
    createdBy: row.created_by,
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

export async function getMyWalletSummary(): Promise<WalletSummary> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("get_my_wallet_summary");

    if (error) {
      throw error;
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    return {
      balance: Number(payload.balance ?? 0),
      leadCost: Number(payload.lead_cost ?? 5),
      totalCreditsAdded: Number(payload.total_credits_added ?? 0),
      totalCreditsCharged: Number(payload.total_credits_charged ?? 0),
    };
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function listMyWalletEntries(): Promise<WalletEntry[]> {
  try {
    const agentId = await requireAuthenticatedUserId();
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("wallet_entries")
      .select(WALLET_ENTRY_SELECT)
      .eq("agent_id", agentId)
      .order("created_at", { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []).map(mapWalletEntry);
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function requestDemoWalletTopUp(
  amount: DemoTopUpAmount = 50
): Promise<DemoTopUpResult> {
  try {
    if (!ALLOWED_TOP_UP_AMOUNTS.has(amount)) {
      throw new DataError("invalid_input", "Choose a top-up of 25, 50, or 100 credits.");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("request_demo_wallet_top_up", {
      p_amount: amount,
    });

    if (error) {
      throw error;
    }

    const payload = (data ?? {}) as Record<string, unknown>;
    return {
      newBalance: Number(payload.new_balance ?? 0),
      amountAdded: Number(payload.amount_added ?? amount),
    };
  } catch (err) {
    throw normalizeError(err);
  }
}
