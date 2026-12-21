import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { normalizeError } from "@/data";
import {
  listMyListings,
  listingsQueryKeys,
  type AgentListing,
  type ListingStatus,
} from "@/data/listings";
import {
  getAgentListingStats,
  statsQueryKeys,
  type AgentListingStat,
} from "@/data/stats";
import {
  calculateListingQualityScore,
  type QualityScoreGrade,
  type QualityScoreResult,
} from "@/shared/quality-score";
import type { StatusTagVariant } from "@/shared/ui";

export interface AgentStatsRow {
  stat: AgentListingStat;
  listing: AgentListing | null;
  coverUrl: string | null;
  qualityScore: QualityScoreResult | null;
}

export interface AgentStatsTotals {
  totalViews: number;
  totalSaves: number;
  totalLeads: number;
  totalBillableLeads: number;
  totalUnpaidLeads: number;
  publishedCount: number;
}

export function getStatsErrorMessage(error: unknown): string {
  return normalizeError(error).userMessage;
}

export function getQualityGradeVariant(
  grade: QualityScoreGrade,
): StatusTagVariant {
  switch (grade) {
    case "Excellent":
      return "strong";
    case "Strong":
      return "outline";
    case "Fair":
      return "muted";
    case "Needs work":
    default:
      return "neutral";
  }
}

export function getListingStatusLabel(status: ListingStatus): string {
  switch (status) {
    case "published":
      return "Published";
    case "pending_review":
      return "Pending review";
    case "draft":
      return "Draft";
    case "rejected":
      return "Rejected";
    case "archived":
    default:
      return "Archived";
  }
}

function getCoverPhotoUrl(listing: AgentListing | null): string | null {
  if (!listing || listing.photos.length === 0) {
    return null;
  }
  const sorted = [...listing.photos].sort((a, b) => a.position - b.position);
  return sorted[0]?.thumbUrl || sorted[0]?.publicUrl || null;
}

export function buildListingStatsRows(
  stats: readonly AgentListingStat[],
  listings: readonly AgentListing[],
): { rows: AgentStatsRow[]; totals: AgentStatsTotals } {
  const listingsById = new Map<string, AgentListing>();
  for (const listing of listings) {
    listingsById.set(listing.id, listing);
  }

  let totalViews = 0;
  let totalSaves = 0;
  let totalLeads = 0;
  let totalBillableLeads = 0;
  let totalUnpaidLeads = 0;
  let publishedCount = 0;

  const rows: AgentStatsRow[] = stats.map((stat) => {
    totalViews += stat.viewsCount;
    totalSaves += stat.savesCount;
    totalLeads += stat.leadsCount;
    totalBillableLeads += stat.billableLeadsCount;
    totalUnpaidLeads += stat.unpaidLeadsCount;
    if (stat.status === "published") {
      publishedCount += 1;
    }

    const listing = listingsById.get(stat.listingId) ?? null;
    const qualityScore = listing
      ? calculateListingQualityScore({
          title: listing.title,
          description: listing.description,
          locality: listing.locality,
          priceRupees: listing.priceRupees,
          priceHidden: listing.priceHidden,
          areaSqft: listing.areaSqft,
          bedrooms: listing.bedrooms,
          bathrooms: listing.bathrooms,
          latitude: listing.latitude,
          longitude: listing.longitude,
          features: listing.features,
          photoCount: listing.photos.length,
        })
      : null;

    return {
      stat,
      listing,
      coverUrl: getCoverPhotoUrl(listing),
      qualityScore,
    };
  });

  return {
    rows,
    totals: {
      totalViews,
      totalSaves,
      totalLeads,
      totalBillableLeads,
      totalUnpaidLeads,
      publishedCount,
    },
  };
}

export function useAgentStats() {
  const statsQuery = useQuery<AgentListingStat[]>({
    queryKey: statsQueryKeys.agentListings(),
    queryFn: getAgentListingStats,
  });

  const listingsQuery = useQuery<AgentListing[]>({
    queryKey: listingsQueryKeys.mine(),
    queryFn: listMyListings,
  });

  const { rows, totals } = useMemo(
    () =>
      buildListingStatsRows(statsQuery.data ?? [], listingsQuery.data ?? []),
    [statsQuery.data, listingsQuery.data],
  );

  const isLoading = statsQuery.isLoading || listingsQuery.isLoading;
  const isRefetching = statsQuery.isRefetching || listingsQuery.isRefetching;
  const error = statsQuery.error ?? listingsQuery.error ?? null;

  async function refetch() {
    await Promise.all([statsQuery.refetch(), listingsQuery.refetch()]);
  }

  return {
    rows,
    totals,
    isLoading,
    isRefetching,
    error,
    refetch,
  };
}
