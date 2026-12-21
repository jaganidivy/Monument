import { useMemo, useState } from "react";
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { LeadRecord } from "@/data/leads";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  Chip,
  CompactRowSkeleton,
  Divider,
  EmptyState,
  ErrorState,
  StatusTag,
} from "@/shared/ui";
import {
  formatCreditsCount,
  formatLeadDate,
  getLeadAgentLine,
  getLeadBillingMeta,
  getLeadContextLine,
  getLeadErrorMessage,
  getLeadKindMeta,
  getLeadSenderLabel,
  getLeadStatusMeta,
  useAllLeadsForAdmin,
} from "../useLeads";

type AdminLeadFilter =
  | "all"
  | "inquiry"
  | "vendor"
  | "charged"
  | "unpaid"
  | "unverified"
  | "duplicate";

const FILTER_OPTIONS: { value: AdminLeadFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "inquiry", label: "Inquiry" },
  { value: "vendor", label: "Vendor Lead" },
  { value: "charged", label: "Charged" },
  { value: "unpaid", label: "Unpaid" },
  { value: "unverified", label: "Unverified" },
  { value: "duplicate", label: "Duplicate" },
];

function matchesFilter(lead: LeadRecord, filter: AdminLeadFilter): boolean {
  switch (filter) {
    case "inquiry":
      return lead.kind === "inquiry";
    case "vendor":
      return lead.kind === "vendor";
    case "charged":
      return lead.billingStatus === "charged";
    case "unpaid":
      return lead.billingStatus === "unpaid";
    case "unverified":
      return lead.billingStatus === "unverified";
    case "duplicate":
      return lead.billingStatus === "duplicate";
    case "all":
    default:
      return true;
  }
}

export function AdminAllLeadsScreen() {
  const { colors, spacing } = useTheme();
  const {
    data: leads = [],
    isLoading,
    isRefetching,
    error,
    refetch,
  } = useAllLeadsForAdmin();

  const [activeFilter, setActiveFilter] = useState<AdminLeadFilter>("all");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const counts = useMemo(() => {
    const map: Record<AdminLeadFilter, number> = {
      all: leads.length,
      inquiry: 0,
      vendor: 0,
      charged: 0,
      unpaid: 0,
      unverified: 0,
      duplicate: 0,
    };
    for (const lead of leads) {
      if (lead.kind === "inquiry") {
        map.inquiry += 1;
      } else if (lead.kind === "vendor") {
        map.vendor += 1;
      }
      map[lead.billingStatus] += 1;
    }
    return map;
  }, [leads]);

  const filteredLeads = useMemo(
    () => leads.filter((lead) => matchesFilter(lead, activeFilter)),
    [leads, activeFilter],
  );

  function toggleExpanded(leadId: string) {
    setExpandedIds((prev) => ({
      ...prev,
      [leadId]: !prev[leadId],
    }));
  }

  function renderLeadCard({ item }: { item: LeadRecord }) {
    const kindMeta = getLeadKindMeta(item.kind);
    const billingMeta = getLeadBillingMeta(item);
    const statusMeta = getLeadStatusMeta(item.status);
    const senderLabel = getLeadSenderLabel(item);
    const agentLine = getLeadAgentLine(item);
    const contextLine = getLeadContextLine(item);
    const dateLabel = formatLeadDate(item.createdAt, true);
    const isExpanded = Boolean(expandedIds[item.id]);
    const creditsLabel =
      item.creditsCharged > 0
        ? `-${formatCreditsCount(item.creditsCharged)}`
        : "0 credits";

    return (
      <Card
        testID={`admin-lead-card-${item.id}`}
        accessibilityLabel={`${kindMeta.label} from ${senderLabel}, ${agentLine}, ${contextLine}, ${billingMeta.shortLabel}, ${creditsLabel}, ${dateLabel}`}
        accessibilityHint={isExpanded ? "Hides message details" : "Shows message details"}
        onPress={() => toggleExpanded(item.id)}
        style={{ gap: spacing.sm }}
      >
        <View style={[styles.topRow, { gap: spacing.sm }]}>
          <StatusTag
            testID={`admin-lead-kind-${item.id}`}
            label={kindMeta.label}
            variant={kindMeta.variant}
          />
          <AppText variant="labelSm" color="onSurfaceVariant" tabular>
            {dateLabel}
          </AppText>
        </View>

        <View style={{ gap: 2 }}>
          <AppText variant="headlineSm" color="onSurface" numberOfLines={1}>
            {senderLabel}
          </AppText>
          <AppText variant="bodySm" color="onSurfaceVariant" numberOfLines={1}>
            {agentLine}
          </AppText>
          <AppText variant="bodySm" color="onSurfaceVariant" numberOfLines={1}>
            {contextLine}
          </AppText>
        </View>

        <View
          style={[
            styles.billingRow,
            { gap: spacing.xs + 2, paddingTop: spacing.xs },
          ]}
        >
          <StatusTag
            testID={`admin-lead-billing-${item.id}`}
            label={billingMeta.shortLabel}
            variant={billingMeta.variant}
          />
          <AppText
            testID={`admin-lead-credits-${item.id}`}
            variant="labelMd"
            color="onSurface"
            tabular
          >
            {creditsLabel}
          </AppText>
          <StatusTag
            testID={`admin-lead-status-${item.id}`}
            label={statusMeta.label}
            variant={statusMeta.variant}
          />
          <AppText
            variant="labelSm"
            color="onSurfaceVariant"
            style={styles.expandHint}
          >
            {isExpanded ? "Hide message" : "View message"}
          </AppText>
        </View>

        {isExpanded ? (
          <View style={{ gap: spacing.sm, paddingTop: spacing.xs }}>
            <Divider />
            <AppText
              testID={`admin-lead-message-${item.id}`}
              variant="bodySm"
              color="onSurfaceVariant"
            >
              {item.message}
            </AppText>
          </View>
        ) : null}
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
            Admin audit · Demo data
          </AppText>
          <AppText
            variant="displayLgMobile"
            color="onBackground"
            accessibilityRole="header"
          >
            All leads
          </AppText>
        </View>

        {!isLoading && !error ? (
          <Card
            testID="admin-leads-summary"
            variant="muted"
            padding="sm"
            style={[styles.summaryCard, { gap: spacing.sm }]}
          >
            <View style={styles.summaryItem}>
              <AppText variant="headlineSm" color="onSurface" tabular>
                {counts.all}
              </AppText>
              <AppText variant="labelSm" color="onSurfaceVariant">
                Total
              </AppText>
            </View>
            <Divider orientation="vertical" />
            <View style={styles.summaryItem}>
              <AppText variant="headlineSm" color="onSurface" tabular>
                {counts.vendor}
              </AppText>
              <AppText variant="labelSm" color="onSurfaceVariant">
                Vendor
              </AppText>
            </View>
            <Divider orientation="vertical" />
            <View style={styles.summaryItem}>
              <AppText variant="headlineSm" color="onSurface" tabular>
                {counts.charged}
              </AppText>
              <AppText variant="labelSm" color="onSurfaceVariant">
                Charged
              </AppText>
            </View>
            <Divider orientation="vertical" />
            <View style={styles.summaryItem}>
              <AppText variant="headlineSm" color="onSurface" tabular>
                {counts.unpaid}
              </AppText>
              <AppText variant="labelSm" color="onSurfaceVariant">
                Unpaid
              </AppText>
            </View>
          </Card>
        ) : null}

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
                testID={`admin-leads-filter-${option.value}`}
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
          testID="admin-leads-loading"
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xl,
            gap: spacing.md,
          }}
        >
          <CompactRowSkeleton testID="admin-leads-skeleton-1" />
          <CompactRowSkeleton testID="admin-leads-skeleton-2" />
          <CompactRowSkeleton testID="admin-leads-skeleton-3" />
        </ScrollView>
      ) : error ? (
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.md,
          }}
        >
          <ErrorState
            testID="admin-leads-error"
            title="Couldn't load leads"
            message={getLeadErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          testID="admin-leads-list"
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
                testID="admin-leads-empty"
                title="No leads recorded yet"
                message="Inquiry and Vendor Lead records across all agencies will appear here once submitted."
              />
            ) : (
              <EmptyState
                testID="admin-leads-filter-empty"
                title="No leads match this filter"
                message="Try switching to another kind or billing status filter."
                actionLabel="Show all"
                actionVariant="secondary"
                actionTestID="admin-leads-show-all"
                onAction={() => setActiveFilter("all")}
              />
            )
          }
          ListFooterComponent={
            <AppText
              testID="admin-leads-demo-disclosure"
              variant="bodySm"
              color="onSurfaceVariant"
              align="center"
              style={{ paddingTop: spacing.sm }}
            >
              Sample leads and simulated credit charges are illustrative demo
              data.
            </AppText>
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
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryItem: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  billingRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  expandHint: {
    marginLeft: "auto",
  },
});
