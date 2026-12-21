export type WalletEntryType = "top_up" | "lead_charge" | "adjustment";

export type DemoTopUpAmount = 25 | 50 | 100;

export interface WalletSummary {
  balance: number;
  leadCost: number;
  totalCreditsAdded: number;
  totalCreditsCharged: number;
}

export interface WalletEntry {
  id: string;
  agentId: string;
  leadId: string | null;
  entryType: WalletEntryType;
  amount: number;
  note: string;
  createdBy: string | null;
  createdAt: string;
}

export interface DemoTopUpResult {
  newBalance: number;
  amountAdded: number;
}
