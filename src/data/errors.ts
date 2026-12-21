export type AppErrorCode =
  | "config_missing"
  | "network_error"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "not_approved"
  | "email_unverified"
  | "duplicate_inquiry"
  | "insufficient_credits"
  | "min_photos_required"
  | "invalid_input"
  | "conflict"
  | "unknown";

const ERROR_MESSAGES: Record<AppErrorCode, string> = {
  config_missing:
    "App configuration is incomplete. Check your Supabase environment settings.",
  network_error:
    "Unable to reach Monument right now. Check your connection and try again.",
  unauthorized: "Please sign in to continue.",
  forbidden: "You do not have permission to perform this action.",
  not_found: "We could not find what you were looking for.",
  not_approved: "Your account or listing must be approved before doing this.",
  email_unverified: "Verify your email address first to complete this action.",
  duplicate_inquiry:
    "You already sent an inquiry for this home within the last 7 days.",
  insufficient_credits:
    "Not enough lead credits. The lead was still recorded without a charge.",
  min_photos_required: "A published listing must keep at least 2 photos.",
  invalid_input: "Some details look incomplete or invalid. Check and try again.",
  conflict: "This item already exists or conflicts with a recent change.",
  unknown: "Something went wrong. Please try again.",
};

const KNOWN_CODES = new Set<string>(Object.keys(ERROR_MESSAGES));

export class DataError extends Error {
  readonly code: AppErrorCode;
  readonly userMessage: string;
  readonly status?: number;

  constructor(code: AppErrorCode, message?: string, status?: number) {
    const userMessage = message ?? ERROR_MESSAGES[code];
    super(userMessage);
    this.name = "DataError";
    this.code = code;
    this.userMessage = userMessage;
    this.status = status;
  }
}

export function getErrorMessage(code: AppErrorCode): string {
  return ERROR_MESSAGES[code];
}

interface RawLikeError {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  status?: unknown;
  name?: unknown;
}

function mapCodeFromText(text: string): AppErrorCode | null {
  const lower = text.toLowerCase();
  if (lower.includes("duplicate_inquiry")) return "duplicate_inquiry";
  if (lower.includes("not_approved")) return "not_approved";
  if (lower.includes("insufficient_credits")) return "insufficient_credits";
  if (lower.includes("min_photos_required")) return "min_photos_required";
  if (lower.includes("email_unverified")) return "email_unverified";
  if (
    lower.includes("network request failed") ||
    lower.includes("failed to fetch") ||
    lower.includes("fetch failed")
  ) {
    return "network_error";
  }
  if (lower.includes("jwt expired") || lower.includes("not authenticated")) {
    return "unauthorized";
  }
  return null;
}

/**
 * Normalizes Supabase / PostgREST / Auth / network errors into a single
 * typed `DataError`. Screens never receive raw backend error objects.
 */
export function normalizeError(err: unknown): DataError {
  if (err instanceof DataError) {
    return err;
  }

  if (typeof err === "object" && err !== null) {
    const raw = err as RawLikeError;
    const rawCode = typeof raw.code === "string" ? raw.code : "";
    const rawMessage = typeof raw.message === "string" ? raw.message : "";
    const status = typeof raw.status === "number" ? raw.status : undefined;

    if (KNOWN_CODES.has(rawCode)) {
      return new DataError(rawCode as AppErrorCode, undefined, status);
    }

    const mappedFromMessage = mapCodeFromText(rawMessage);
    if (mappedFromMessage) {
      return new DataError(mappedFromMessage, undefined, status);
    }

    // Standard Postgres / PostgREST / HTTP codes
    if (rawCode === "42501" || status === 403) {
      return new DataError("forbidden", undefined, status);
    }
    if (rawCode === "PGRST301" || status === 401) {
      return new DataError("unauthorized", undefined, status);
    }
    if (rawCode === "PGRST116" || status === 404) {
      return new DataError("not_found", undefined, status);
    }
    if (rawCode === "23505" || status === 409) {
      return new DataError("conflict", undefined, status);
    }
    if (rawCode === "22P02" || rawCode === "23514" || status === 400) {
      return new DataError("invalid_input", undefined, status);
    }
    if (raw.name === "TypeError" && rawMessage.toLowerCase().includes("fetch")) {
      return new DataError("network_error", undefined, status);
    }

    return new DataError("unknown", undefined, status);
  }

  if (typeof err === "string") {
    const mapped = mapCodeFromText(err);
    if (mapped) {
      return new DataError(mapped);
    }
  }

  return new DataError("unknown");
}
