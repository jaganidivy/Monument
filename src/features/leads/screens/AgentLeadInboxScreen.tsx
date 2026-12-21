import { useMemo, useState } from "react";
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import type { LeadRecord } from "@/data/leads";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  Chip,
  CompactRowSkeleton,
  EmptyState,
  ErrorState,
  StatusTag,
} from "@/shared/ui";
import {
  formatLeadDate,
  getLeadBillingMeta,
  getLeadContextLine,
  getLeadErrorMessage,
  getLeadKindMeta,
  getLeadSenderLabel,
  getLeadStatusMeta,
  useMyLeads,
} from "../useLeads";

type AgentLeadFilter = "all" | "inquiry" | "vendor" | "new" | "unpaid";

const FILTER_OPTIONS: { value: AgentLeadFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "inquiry", label: "Inquiry" },
  { value: "vendor", label: "Vendor Lead" },
  { value: "new", label: "New" },
  { value: "unpaid", label: "Unpaid" },
];

function matchesFilter(lead: LeadRecord, filter: AgentLeadFilter): boolean {
  switch (filter) {
    case "inquiry":
      return lead.kind === "inquiry";
    case "vendor":
      return lead.kind === "vendor";
    case "new":
      return lead.status === "new";
    case "unpaid":
      return lead.billingStatus === "unpaid";
    case "all":
    default:
      return true;
  }
}

export function AgentLeadInboxScreen() {
  const router = useRouter();
  const { colors, spacing } = useTheme();
  const {
    data: leads = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useMyLeads();

  const [activeFilter, setActiveFilter] = useState<AgentLeadFilter>("all");

  const counts = useMemo(() => {
    const map: Record<AgentLeadFilter, number> = {
      all: leads.length,
      inquiry: 0,
      vendor: 0,
      new: 0,
      unpaid: 0,
    };
    for (const lead of leads) {
      if (lead.kind === "inquiry") {
        map.inquiry += 1;
      } else if (lead.kind === "vendor") {
        map.vendor += 1;
      }
      if (lead.status === "new") {
        map.new += 1;
      }
      if (lead.billingStatus === "unpaid") {
        map.unpaid += 1;
      }
    }
    return map;
  }, [leads]);

  const filteredLeads = useMemo(
    () => leads.filter((lead) => matchesFilter(lead, activeFilter)),
    [leads, activeFilter],
  );

  function openLead(leadId: string) {
    router.push({
      pathname: "/(agent)/leads/[id]",
      params: { id: leadId },
    });
  }

  function renderLeadCard({ item }: { item: LeadRecord }) {
    const kindMeta = getLeadKindMeta(item.kind);
    const statusMeta = getLeadStatusMeta(item.status);
    const billingMeta = getLeadBillingMeta(item);
    const senderLabel = getLeadSenderLabel(item);
    const contextLine = getLeadContextLine(item);
    const dateLabel = formatLeadDate(item.createdAt);
    const isNew = item.status === "new";

    return (
      <Card
        testID={`agent-lead-card-${item.id}`}
        accessibilityLabel={`${kindMeta.label} from ${senderLabel}, ${contextLine}, ${billingMeta.label}, ${statusMeta.label}, ${dateLabel}`}
        accessibilityHint="Opens lead details"
        onPress={() => openLead(item.id)}
        style={[
          styles.card,
          { gap: spacing.sm },
          isNew ? { borderColor: colors.primary } : undefined,
        ]}
      >
        <View style={[styles.topRow, { gap: spacing.sm }]}>
          <View style={[styles.senderBlock, { gap: 2 }]}>
            <AppText
              variant="headlineSm"
              color="onSurface"
              numberOfLines={1}
            >
              {senderLabel}
            </AppText>
            <AppText
              variant="bodySm"
              color="onSurfaceVariant"
              numberOfLines={1}
            >
              {contextLine}
            </AppText>
          </View>
          <AppText
            variant="labelSm"
            color="onSurfaceVariant"
            tabular
            style={styles.dateText}
          >
            {dateLabel}
          </AppText>
        </View>

        <AppText
          variant="bodySm"
          color="onSurfaceVariant"
          numberOfLines={2}
        >
          {item.message}
        </AppText>

        <View
          style={[
            styles.tagRow,
            { gap: spacing.xs + 2, paddingTop: spacing.xs },
          ]}
        >
          <StatusTag
            testID={`agent-lead-kind-${item.id}`}
            label={kindMeta.label}
            variant={kindMeta.variant}
          />
          <StatusTag
            testID={`agent-lead-billing-${item.id}`}
            label={billingMeta.label}
            variant={billingMeta.variant}
            tabular
          />
          <StatusTag
            testID={`agent-lead-status-${item.id}`}
            label={statusMeta.label}
            variant={statusMeta.variant}
          />
        </View>
      </Card>
    );
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.header,
          {
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
            paddingBottom: spacing.sm,
            gap: spacing.md,
          },
        ]}
      >
        <View style={{ gap: spacing.xs }}>
          <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
            Agent inbox · Demo data
          </AppText>
          <AppText
            variant="displayLgMobile"
            color="onBackground"
            accessibilityRole="header"
          >
            Leads
          </AppText>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            gap: spacing.sm,
            paddingRight: spacing.pageMargin,
          }}
        >
          {FILTER_OPTIONS.map((option) => {
            const count = counts[option.value];
            return (
              <Chip
                key={option.value}
                testID={`agent-leads-filter-${option.value}`}
                accessibilityLabel={`${option.label}, ${count} leads`}
                label={`${option.label} (${count})`}
                selected={activeFilter === option.value}
                tabular
                onPress={() => setActiveFilter(option.value)}
              />
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <ScrollView
          testID="agent-leads-loading"
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xl,
            gap: spacing.md,
          }}
        >
          <CompactRowSkeleton testID="agent-leads-skeleton-1" />
          <CompactRowSkeleton testID="agent-leads-skeleton-2" />
          <CompactRowSkeleton testID="agent-leads-skeleton-3" />
        </ScrollView>
      ) : error ? (
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.md,
          }}
        >
          <ErrorState
            testID="agent-leads-error"
            title="Couldn't load your leads"
            message={getLeadErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          testID="agent-leads-list"
          data={filteredLeads}
          keyExtractor={(item) => item.id}
          renderItem={renderLeadCard}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.section,
            gap: spacing.md,
            flexGrow: 1,
          }}
          ListEmptyComponent={
            leads.length === 0 ? (
              <EmptyState
                testID="agent-leads-empty"
                title="No leads yet"
                message="Buyer inquiries on your published listings and private owner Vendor Leads will arrive here."
              />
            ) : (
              <EmptyState
                testID="agent-leads-filter-empty"
                title="No leads match this filter"
                message="Switch to another filter or view all leads in your inbox."
                actionLabel="Show all"
                actionVariant="secondary"
                actionTestID="agent-leads-show-all"
                onAction={() => setActiveFilter("all")}
              />
            )
          }
          ListFooterComponent={
            filteredLeads.length > 0 ? (
              <AppText
                variant="bodySm"
                color="onSurfaceVariant"
                align="center"
                style={{ paddingTop: spacing.sm }}
              >
                Sample leads and simulated credits are illustrative demo data.
              </AppText>
            ) : undefined
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    width: "100%",
  },
  card: {
    width: "100%",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  senderBlock: {
    flex: 1,
    minWidth: 0,
  },
  dateText: {
    flexShrink: 0,
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
});
