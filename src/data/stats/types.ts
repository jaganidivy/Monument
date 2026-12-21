import type { MarketCity } from "@/shared/constants";

import type { ListingStatus } from "../listings/types";

export interface AgentListingStat {
  listingId: string;
  title: string;
  city: MarketCity;
  locality: string;
  status: ListingStatus;
  viewsCount: number;
  savesCount: number;
  leadsCount: number;
  billableLeadsCount: number;
  unpaidLeadsCount: number;
}
