import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  getMyLeadById,
  leadsQueryKeys,
  listAllLeadsForAdmin,
  listMyLeads,
  updateLeadStatus,
  type LeadBillingStatus,
  type LeadKind,
  type LeadRecord,
  type LeadStatus,
} from "@/data/leads";
import { LEAD_DUPLICATE_WINDOW_DAYS } from "@/shared/constants";
import type { StatusTagVariant } from "@/shared/ui";

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function getLeadErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

export function formatLeadDate(
  isoString: string,
  includeTime = false,
): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const day = date.getDate();
  const month = SHORT_MONTHS[date.getMonth()] ?? "";
  if (!includeTime) {
    return `${day} ${month}`;
  }

  const rawHours = date.getHours();
  const meridiem = rawHours >= 12 ? "PM" : "AM";
  const hours = rawHours % 12 === 0 ? 12 : rawHours % 12;
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${day} ${month}, ${hours}:${minutes} ${meridiem}`;
}

export function formatCreditsCount(credits: number): string {
  const safeCredits = Math.max(0, Math.round(credits));
  return safeCredits === 1 ? "1 credit" : `${safeCredits} credits`;
}

export function getLeadKindMeta(
  kind: LeadKind,
  options: { detail?: boolean } = {},
): { label: string; variant: StatusTagVariant } {
  if (kind === "vendor") {
    return { label: "Vendor Lead", variant: "strong" };
  }
  return {
    label: options.detail ? "Inquiry Lead" : "Inquiry",
    variant: "outline",
  };
}

export function getLeadStatusMeta(status: LeadStatus): {
  label: string;
  variant: StatusTagVariant;
} {
  switch (status) {
    case "new":
      return { label: "New", variant: "muted" };
    case "contacted":
      return { label: "Contacted", variant: "outline" };
    case "archived":
    default:
      return { label: "Archived", variant: "neutral" };
  }
}

export function getLeadBillingMeta(
  lead: Pick<LeadRecord, "kind" | "billingStatus" | "creditsCharged">,
): {
  label: string;
  shortLabel: string;
  statusLabel: string;
  variant: StatusTagVariant;
  explanation: string;
} {
  const creditsText = formatCreditsCount(lead.creditsCharged);
  const subject = lead.kind === "vendor" ? "owner request" : "listing";

  switch (lead.billingStatus) {
    case "charged":
      return {
        label:
          lead.creditsCharged > 0
            ? `Charged (-${creditsText})`
            : "Charged",
        shortLabel: "Charged",
        statusLabel: "Charged",
        variant: "outline",
        explanation: `Verified sender and first lead on this ${subject} within ${LEAD_DUPLICATE_WINDOW_DAYS} days. ${creditsText} deducted from your simulated credit wallet.`,
      };
    case "unpaid":
      return {
        label: "Unpaid (insufficient credits)",
        shortLabel: "Unpaid",
        statusLabel: "Unpaid",
        variant: "muted",
        explanation:
          "Your simulated credit balance was insufficient for this lead. The lead was still delivered to your inbox, and your balance never goes negative.",
      };
    case "unverified":
      return {
        label: "Unverified",
        shortLabel: "Unverified",
        statusLabel: "Unverified",
        variant: "neutral",
        explanation:
          "No credits were charged because the sender's email address was not verified when this lead was submitted.",
      };
    case "duplicate":
    default:
      return {
        label: "Duplicate",
        shortLabel: "Duplicate",
        statusLabel: "Duplicate",
        variant: "neutral",
        explanation: `No credits were charged because this sender submitted another lead for the same ${subject} within ${LEAD_DUPLICATE_WINDOW_DAYS} days.`,
      };
  }
}

export function getLeadSenderLabel(
  lead: Pick<LeadRecord, "kind" | "senderDisplayName">,
): string {
  const trimmed = lead.senderDisplayName?.trim();
  if (trimmed) {
    return trimmed;
  }
  return lead.kind === "vendor" ? "Private owner" : "Prospective buyer";
}

export function getLeadContextLine(
  lead: Pick<LeadRecord, "kind" | "listingTitle" | "locality" | "city">,
): string {
  const location = [lead.locality?.trim(), lead.city?.trim()]
    .filter(Boolean)
    .join(", ");
  const title = lead.listingTitle?.trim();

  if (title && location) {
    return `${title} · ${location}`;
  }
  if (title) {
    return title;
  }
  if (location) {
    return lead.kind === "vendor"
      ? `Private residence · ${location}`
      : location;
  }
  return lead.kind === "vendor" ? "Private owner mandate" : "Property inquiry";
}

export function getLeadAgentLine(lead: {
  agentId: string;
  agentDisplayName?: string | null;
  agencyName?: string | null;
}): string {
  const agent = lead.agentDisplayName?.trim();
  const agency = lead.agencyName?.trim();
  if (agent && agency) {
    return `To ${agent} · ${agency}`;
  }
  if (agent) {
    return `To ${agent}`;
  }
  if (agency) {
    return `To ${agency}`;
  }
  return `Agent ref ${lead.agentId.slice(0, 8)}`;
}

export function isLeadBillingStatus(
  value: string,
): value is LeadBillingStatus {
  return (
    value === "charged" ||
    value === "unpaid" ||
    value === "unverified" ||
    value === "duplicate"
  );
}

export function useMyLeads() {
  return useQuery({
    queryKey: leadsQueryKeys.mine(),
    queryFn: listMyLeads,
  });
}

export function useMyLead(id: string | undefined) {
  return useQuery({
    queryKey: leadsQueryKeys.detail(id ?? ""),
    queryFn: () => getMyLeadById(id as string),
    enabled: Boolean(id),
  });
}

export function useUpdateLeadStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: LeadStatus }) =>
      updateLeadStatus(id, status),
    onSuccess: (_result, { id, status }) => {
      queryClient.setQueryData<LeadRecord | null | undefined>(
        leadsQueryKeys.detail(id),
        (prev) => (prev ? { ...prev, status } : prev),
      );
      queryClient.setQueryData<LeadRecord[] | undefined>(
        leadsQueryKeys.mine(),
        (prev) =>
          prev
            ? prev.map((item) =>
                item.id === id ? { ...item, status } : item,
              )
            : prev,
      );
      void queryClient.invalidateQueries({
        queryKey: leadsQueryKeys.detail(id),
      });
      void queryClient.invalidateQueries({ queryKey: leadsQueryKeys.mine() });
    },
  });
}

export function useAllLeadsForAdmin() {
  return useQuery({
    queryKey: leadsQueryKeys.adminAll(),
    queryFn: listAllLeadsForAdmin,
  });
}
