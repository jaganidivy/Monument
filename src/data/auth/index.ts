import type { Database, Json } from "@/types/database";

import { getSupabaseClient, isSupabaseConfigured } from "../client";
import { DataError, normalizeError } from "../errors";
import type {
  AgentApplication,
  AgentStatus,
  AuthSessionState,
  Profile,
} from "./types";

export type {
  Agency,
  AgentApplication,
  AgentStatus,
  AuthSessionState,
  Profile,
  UserRole,
} from "./types";

export const authQueryKeys = {
  all: ["auth"] as const,
  session: () => ["auth", "session"] as const,
};

const EMPTY_AUTH_STATE: AuthSessionState = {
  userId: null,
  email: null,
  isEmailVerified: false,
  profile: null,
  agentApplication: null,
};

type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
type AgencySummary = {
  name: string;
  city: string;
  rera_number: string | null;
};
type AgentProfileWithAgencyRow = {
  id: string;
  user_id: string;
  agency_id: string;
  status: AgentStatus;
  review_note: string | null;
  created_at: string;
  updated_at: string;
  agency: AgencySummary | AgencySummary[] | null;
};

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    role: row.role,
    displayName: row.display_name,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapAgentApplicationRow(
  row: AgentProfileWithAgencyRow
): AgentApplication | null {
  const agency = Array.isArray(row.agency) ? row.agency[0] : row.agency;
  if (!agency) {
    return null;
  }
  return {
    id: row.id,
    userId: row.user_id,
    agencyId: row.agency_id,
    agencyName: agency.name,
    city: agency.city,
    reraNumber: agency.rera_number,
    status: row.status,
    reviewNote: row.review_note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isAgentStatus(value: unknown): value is AgentStatus {
  return value === "pending" || value === "approved" || value === "rejected";
}

function parseAgentApplicationJson(payload: Json): AgentApplication {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new DataError("unknown");
  }

  const {
    id,
    user_id,
    agency_id,
    agency_name,
    city,
    rera_number,
    status,
    review_note,
    created_at,
    updated_at,
  } = payload;

  if (
    typeof id !== "string" ||
    typeof user_id !== "string" ||
    typeof agency_id !== "string" ||
    typeof agency_name !== "string" ||
    typeof city !== "string" ||
    !isAgentStatus(status) ||
    typeof created_at !== "string" ||
    typeof updated_at !== "string"
  ) {
    throw new DataError("unknown");
  }

  return {
    id,
    userId: user_id,
    agencyId: agency_id,
    agencyName: agency_name,
    city,
    reraNumber: typeof rera_number === "string" ? rera_number : null,
    status,
    reviewNote: typeof review_note === "string" ? review_note : null,
    createdAt: created_at,
    updatedAt: updated_at,
  };
}

function normalizeAuthError(err: unknown): DataError {
  if (typeof err === "object" && err !== null) {
    const raw = err as { code?: unknown; message?: unknown };
    if (raw.code === "28000" || raw.message === "unauthorized") {
      return new DataError("unauthorized");
    }
    if (raw.message === "forbidden") {
      return new DataError("forbidden");
    }
    if (raw.message === "invalid_input") {
      return new DataError("invalid_input");
    }
    if (raw.message === "conflict") {
      return new DataError("conflict");
    }
  }
  return normalizeError(err);
}

export async function getCurrentAuthState(): Promise<AuthSessionState> {
  try {
    const supabase = getSupabaseClient();
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      throw sessionError;
    }

    const user = session?.user;
    if (!user) {
      return EMPTY_AUTH_STATE;
    }

    const [profileResult, applicationResult, verifiedResult] =
      await Promise.all([
        supabase
          .from("profiles")
          .select("id, role, display_name, email, created_at, updated_at")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("agent_profiles")
          .select(
            "id, user_id, agency_id, status, review_note, created_at, updated_at, agency:agencies(name, city, rera_number)"
          )
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase.rpc("is_email_verified"),
      ]);

    if (profileResult.error) {
      throw profileResult.error;
    }
    if (applicationResult.error) {
      throw applicationResult.error;
    }
    if (verifiedResult.error) {
      throw verifiedResult.error;
    }

    return {
      userId: user.id,
      email: user.email ?? null,
      isEmailVerified: Boolean(verifiedResult.data),
      profile: profileResult.data ? mapProfile(profileResult.data) : null,
      agentApplication: applicationResult.data
        ? mapAgentApplicationRow(
            applicationResult.data as unknown as AgentProfileWithAgencyRow
          )
        : null,
    };
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthSessionState> {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      throw error;
    }

    return await getCurrentAuthState();
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export async function signUpWithEmail(input: {
  email: string;
  password: string;
  displayName: string;
}): Promise<{ state: AuthSessionState; needsEmailVerification: boolean }> {
  try {
    const trimmedEmail = input.email.trim();
    const trimmedName = input.displayName.trim();
    if (!trimmedEmail || !input.password || trimmedName.length < 1) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    // Invariant I4: never pass a role in user metadata. The DB trigger always assigns 'buyer'.
    const { data, error } = await supabase.auth.signUp({
      email: trimmedEmail,
      password: input.password,
      options: {
        data: {
          display_name: trimmedName,
        },
      },
    });

    if (error) {
      throw error;
    }

    if (!data.session) {
      return {
        state: {
          userId: data.user?.id ?? null,
          email: data.user?.email ?? trimmedEmail,
          isEmailVerified: Boolean(data.user?.email_confirmed_at),
          profile: null,
          agentApplication: null,
        },
        needsEmailVerification: true,
      };
    }

    const state = await getCurrentAuthState();
    return {
      state,
      needsEmailVerification: !state.isEmailVerified,
    };
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export async function signOut(): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export async function resendVerificationEmail(email: string): Promise<void> {
  try {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: trimmedEmail,
    });
    if (error) {
      throw error;
    }
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export async function updateMyDisplayName(
  displayName: string
): Promise<Profile> {
  try {
    const trimmedName = displayName.trim();
    if (trimmedName.length < 1 || trimmedName.length > 120) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      throw sessionError;
    }

    const userId = session?.user?.id;
    if (!userId) {
      throw new DataError("unauthorized");
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: trimmedName })
      .eq("id", userId)
      .select("id, role, display_name, email, created_at, updated_at")
      .single();

    if (error) {
      throw error;
    }

    return mapProfile(data);
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export async function submitAgentApplication(input: {
  agencyName: string;
  city: string;
  reraNumber?: string;
}): Promise<AgentApplication> {
  try {
    const agencyName = input.agencyName.trim();
    const city = input.city.trim();
    const reraNumber = input.reraNumber?.trim() || null;

    if (agencyName.length < 2 || agencyName.length > 120 || !city) {
      throw new DataError("invalid_input");
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("submit_agent_application", {
      p_agency_name: agencyName,
      p_city: city,
      p_rera_number: reraNumber,
    });

    if (error) {
      throw error;
    }

    return parseAgentApplicationJson(data);
  } catch (err) {
    throw normalizeAuthError(err);
  }
}

export function subscribeToAuthChanges(callback: () => void): () => void {
  if (!isSupabaseConfigured()) {
    return () => {};
  }

  const supabase = getSupabaseClient();
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(() => {
    callback();
  });

  return () => {
    subscription.unsubscribe();
  };
}
