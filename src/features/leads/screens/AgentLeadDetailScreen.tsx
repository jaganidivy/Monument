import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import type { LeadStatus } from "@/data/leads";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  Chip,
  Divider,
  EmptyState,
  ErrorBanner,
  ErrorState,
  SkeletonBlock,
  StatusTag,
} from "@/shared/ui";
import {
  formatCreditsCount,
  formatLeadDate,
  getLeadBillingMeta,
  getLeadErrorMessage,
  getLeadKindMeta,
  getLeadSenderLabel,
  getLeadStatusMeta,
  useMyLead,
  useUpdateLeadStatus,
} from "../useLeads";

const STATUS_OPTIONS: { value: LeadStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "archived", label: "Archived" },
];

export function AgentLeadDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, radii, spacing } = useTheme();

  const leadQuery = useMyLead(id);
  const updateStatusMutation = useUpdateLeadStatus();

  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const lead = leadQuery.data ?? null;

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(agent)/leads");
    }
  }

  async function handleSelectStatus(nextStatus: LeadStatus) {
    if (!lead || lead.status === nextStatus || updateStatusMutation.isPending) {
      return;
    }
    setStatusError(null);
    setStatusFeedback(null);
    try {
      await updateStatusMutation.mutateAsync({
        id: lead.id,
        status: nextStatus,
      });
      const label = getLeadStatusMeta(nextStatus).label;
      setStatusFeedback(`Lead status updated to ${label}.`);
    } catch (err) {
      setStatusError(getLeadErrorMessage(err));
    }
  }

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <View
        style={[
          styles.topBar,
          {
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.md,
            borderBottomColor: colors.outlineVariant,
            gap: spacing.sm,
          },
        ]}
      >
        <Pressable
          testID="agent-lead-detail-back"
          accessibilityRole="button"
          accessibilityLabel="Back to Leads"
          onPress={goBack}
          style={({ pressed }) => [
            styles.backButton,
            {
              borderRadius: radii.full,
              opacity: pressed ? 0.72 : 1,
            },
          ]}
        >
          <AppText variant="titleMd" color="onSurface">
            {"\u2190"}
          </AppText>
        </Pressable>
        <AppText
          variant="headlineMd"
          color="onBackground"
          accessibilityRole="header"
          numberOfLines={1}
          style={styles.flex1}
        >
          Lead detail
        </AppText>
      </View>

      {leadQuery.isLoading ? (
        <ScrollView
          testID="agent-lead-detail-loading"
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
            paddingBottom: spacing.section,
            gap: spacing.lg,
          }}
        >
          <View style={[styles.tagRow, { gap: spacing.sm }]}>
            <SkeletonBlock width={110} height={28} borderRadius={radii.full} />
            <SkeletonBlock width={84} height={28} borderRadius={radii.full} />
          </View>
          <Card style={{ gap: spacing.sm }}>
            <SkeletonBlock width="40%" height={12} />
            <SkeletonBlock width="70%" height={22} tone="high" />
            <SkeletonBlock width="55%" height={14} />
          </Card>
          <Card style={{ gap: spacing.md }}>
            <SkeletonBlock width="30%" height={12} />
            <SkeletonBlock width="60%" height={22} tone="high" />
            <SkeletonBlock width="100%" height={56} />
          </Card>
          <Card variant="muted" style={{ gap: spacing.sm }}>
            <SkeletonBlock width="45%" height={12} />
            <SkeletonBlock width="100%" height={16} />
            <SkeletonBlock width="80%" height={16} />
          </Card>
        </ScrollView>
      ) : leadQuery.error ? (
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
          }}
        >
          <ErrorState
            testID="agent-lead-detail-error"
            title="Couldn't load this lead"
            message={getLeadErrorMessage(leadQuery.error)}
            onRetry={() => {
              void leadQuery.refetch();
            }}
          />
        </View>
      ) : !lead ? (
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
          }}
        >
          <EmptyState
            testID="agent-lead-detail-not-found"
            title="Lead not found"
            message="This lead may have been removed or is not assigned to your account."
            actionLabel="Back to Leads"
            actionTestID="agent-lead-detail-empty-back"
            onAction={goBack}
          />
        </View>
      ) : (
        <LeadDetailBody
          lead={lead}
          statusError={statusError}
          statusFeedback={statusFeedback}
          isUpdatingStatus={updateStatusMutation.isPending}
          onDismissError={() => setStatusError(null)}
          onSelectStatus={handleSelectStatus}
        />
      )}
    </SafeAreaView>
  );
}

interface LeadDetailBodyProps {
  lead: NonNullable<ReturnType<typeof useMyLead>["data"]>;
  statusError: string | null;
  statusFeedback: string | null;
  isUpdatingStatus: boolean;
  onDismissError: () => void;
  onSelectStatus: (status: LeadStatus) => Promise<void>;
}

function LeadDetailBody({
  lead,
  statusError,
  statusFeedback,
  isUpdatingStatus,
  onDismissError,
  onSelectStatus,
}: LeadDetailBodyProps) {
  const { spacing } = useTheme();
  const kindMeta = getLeadKindMeta(lead.kind, { detail: true });
  const statusMeta = getLeadStatusMeta(lead.status);
  const billingMeta = getLeadBillingMeta(lead);
  const senderLabel = getLeadSenderLabel(lead);
  const locationParts = [lead.locality?.trim(), lead.city?.trim()].filter(
    Boolean,
  );
  const locationLabel = locationParts.join(", ") || "Location unavailable";
  const contextEyebrow =
    lead.kind === "vendor" ? "Owner property brief" : "Linked listing";
  const contextTitle =
    lead.listingTitle?.trim() ||
    (lead.kind === "vendor"
      ? "Private residence mandate"
      : "Property inquiry");

  return (
    <ScrollView
      testID="agent-lead-detail-scroll"
      contentContainerStyle={{
        paddingHorizontal: spacing.pageMargin,
        paddingTop: spacing.lg,
        paddingBottom: spacing.section,
        gap: spacing.lg,
      }}
    >
      <View style={[styles.metaHeaderRow, { gap: spacing.sm }]}>
        <View style={[styles.tagRow, { gap: spacing.sm }]}>
          <StatusTag
            testID="agent-lead-detail-kind"
            label={kindMeta.label}
            variant={kindMeta.variant}
          />
          <StatusTag
            testID="agent-lead-detail-status"
            label={statusMeta.label}
            variant={statusMeta.variant}
          />
        </View>
        <AppText variant="labelSm" color="onSurfaceVariant" tabular>
          {formatLeadDate(lead.createdAt, true)}
        </AppText>
      </View>

      <Card testID="agent-lead-detail-context" style={{ gap: spacing.xs }}>
        <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
          {contextEyebrow}
        </AppText>
        <AppText variant="headlineSm" color="onSurface">
          {contextTitle}
        </AppText>
        <AppText variant="bodySm" color="onSurfaceVariant">
          {locationLabel}
        </AppText>
      </Card>

      <Card testID="agent-lead-detail-sender" style={{ gap: spacing.md }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
            {lead.kind === "vendor" ? "Private owner" : "Buyer"}
          </AppText>
          <AppText variant="headlineSm" color="onSurface">
            {senderLabel}
          </AppText>
        </View>

        <Divider />

        <View style={[styles.pairRow, { gap: spacing.md }]}>
          <View style={[styles.flex1, { gap: 2 }]}>
            <AppText variant="labelSm" color="onSurfaceVariant">
              Verification
            </AppText>
            <AppText variant="bodyMd" color="onSurface">
              {lead.isEmailVerified ? "Verified email" : "Unverified email"}
            </AppText>
          </View>
          <View style={[styles.flex1, { gap: 2 }]}>
            <AppText variant="labelSm" color="onSurfaceVariant">
              Duplicate check
            </AppText>
            <AppText variant="bodyMd" color="onSurface">
              {lead.isDuplicate ? "Duplicate" : "Unique"}
            </AppText>
          </View>
        </View>

        <Divider />

        <View style={{ gap: spacing.xs }}>
          <AppText variant="labelSm" color="onSurfaceVariant">
            Message
          </AppText>
          <AppText
            testID="agent-lead-detail-message"
            variant="bodyMd"
            color="onSurface"
          >
            {lead.message}
          </AppText>
        </View>
      </Card>

      <Card
        testID="agent-lead-detail-billing"
        variant="muted"
        style={{ gap: spacing.md }}
      >
        <View style={[styles.billingHeaderRow, { gap: spacing.sm }]}>
          <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
            Billing breakdown
          </AppText>
          <StatusTag
            testID="agent-lead-detail-billing-tag"
            label={billingMeta.label}
            variant={billingMeta.variant}
            tabular
          />
        </View>

        <View style={{ gap: spacing.sm }}>
          <View style={styles.detailRow}>
            <AppText variant="bodySm" color="onSurfaceVariant">
              Billable
            </AppText>
            <AppText
              testID="agent-lead-detail-is-billable"
              variant="bodyMd"
              color="onSurface"
            >
              {lead.isBillable ? "Yes" : "No"}
            </AppText>
          </View>
          <Divider />
          <View style={styles.detailRow}>
            <AppText variant="bodySm" color="onSurfaceVariant">
              Billing status
            </AppText>
            <AppText
              testID="agent-lead-detail-billing-status"
              variant="bodyMd"
              color="onSurface"
            >
              {billingMeta.statusLabel}
            </AppText>
          </View>
          <Divider />
          <View style={styles.detailRow}>
            <AppText variant="bodySm" color="onSurfaceVariant">
              Credits charged
            </AppText>
            <AppText
              testID="agent-lead-detail-credits-charged"
              variant="bodyMd"
              color="onSurface"
              tabular
            >
              {formatCreditsCount(lead.creditsCharged)}
            </AppText>
          </View>
        </View>

        <AppText
          testID="agent-lead-detail-billing-explanation"
          variant="bodySm"
          color="onSurfaceVariant"
        >
          {billingMeta.explanation}
        </AppText>
      </Card>

      <Card testID="agent-lead-detail-status-card" style={{ gap: spacing.sm }}>
        <View style={{ gap: 2 }}>
          <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
            Lead status
          </AppText>
          <AppText variant="bodySm" color="onSurfaceVariant">
            Track follow-up progress inside your agency workspace.
          </AppText>
        </View>

        {statusError ? (
          <ErrorBanner
            testID="agent-lead-detail-status-error"
            message={statusError}
            onDismiss={onDismissError}
          />
        ) : null}

        <View style={[styles.statusChipsRow, { gap: spacing.sm }]}>
          {STATUS_OPTIONS.map((option) => (
            <Chip
              key={option.value}
              testID={`agent-lead-status-chip-${option.value}`}
              accessibilityLabel={`Set lead status to ${option.label}`}
              label={option.label}
              selected={lead.status === option.value}
              disabled={isUpdatingStatus}
              onPress={() => {
                void onSelectStatus(option.value);
              }}
            />
          ))}
        </View>

        {isUpdatingStatus ? (
          <AppText variant="labelMd" color="onSurfaceVariant">
            Updating status...
          </AppText>
        ) : statusFeedback ? (
          <AppText
            testID="agent-lead-detail-status-feedback"
            variant="labelMd"
            color="onSurfaceVariant"
          >
            {statusFeedback}
          </AppText>
        ) : null}
      </Card>

      <AppText variant="bodySm" color="onSurfaceVariant" align="center">
        Simulated credit ledger entries and sample leads are illustrative demo
        data.
      </AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
  },
  backButton: {
    minHeight: 48,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  metaHeaderRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  pairRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  billingHeaderRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  statusChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  flex1: {
    flex: 1,
  },
});
