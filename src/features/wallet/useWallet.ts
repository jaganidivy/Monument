import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  getMyWalletSummary,
  listMyWalletEntries,
  requestDemoWalletTopUp,
  walletQueryKeys,
  type DemoTopUpAmount,
  type DemoTopUpResult,
  type WalletEntry,
  type WalletEntryType,
  type WalletSummary,
} from "@/data/wallet";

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

export const DEMO_TOP_UP_AMOUNTS: readonly DemoTopUpAmount[] = [25, 50, 100];

export function getWalletErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

export function formatCreditLabel(credits: number): string {
  const safe = Math.max(0, Math.round(credits));
  return safe === 1 ? "1 credit" : `${safe} credits`;
}

export function formatSignedCredits(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded > 0) {
    return `+${rounded}`;
  }
  if (rounded < 0) {
    return `\u2212${Math.abs(rounded)}`;
  }
  return "0";
}

export function formatWalletDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  const day = date.getDate();
  const month = SHORT_MONTHS[date.getMonth()] ?? "";
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export function getWalletEntryTypeLabel(entryType: WalletEntryType): string {
  switch (entryType) {
    case "top_up":
      return "Demo top-up";
    case "lead_charge":
      return "Lead charge";
    case "adjustment":
    default:
      return "Adjustment";
  }
}

export function getWalletEntryFallbackNote(entryType: WalletEntryType): string {
  switch (entryType) {
    case "top_up":
      return "Simulated demo credit top-up";
    case "lead_charge":
      return "Lead credit entry";
    case "adjustment":
    default:
      return "Admin adjustment";
  }
}

export function useWalletSummary() {
  return useQuery<WalletSummary>({
    queryKey: walletQueryKeys.summary(),
    queryFn: getMyWalletSummary,
  });
}

export function useWalletEntries() {
  return useQuery<WalletEntry[]>({
    queryKey: walletQueryKeys.entries(),
    queryFn: listMyWalletEntries,
  });
}

export function useRequestDemoTopUp() {
  const queryClient = useQueryClient();

  return useMutation<DemoTopUpResult, unknown, DemoTopUpAmount>({
    mutationFn: (amount) => requestDemoWalletTopUp(amount),
    onSuccess: (result) => {
      queryClient.setQueryData<WalletSummary | undefined>(
        walletQueryKeys.summary(),
        (prev) =>
          prev
            ? {
                ...prev,
                balance: result.newBalance,
                totalCreditsAdded: prev.totalCreditsAdded + result.amountAdded,
              }
            : prev,
      );
      void queryClient.invalidateQueries({
        queryKey: walletQueryKeys.summary(),
      });
      void queryClient.invalidateQueries({
        queryKey: walletQueryKeys.entries(),
      });
    },
  });
}
