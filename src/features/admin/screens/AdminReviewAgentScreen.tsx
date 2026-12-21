import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Divider,
  ErrorBanner,
  ErrorState,
  InputField,
  SkeletonBlock,
  StatusTag,
  type StatusTagVariant,
} from "@/shared/ui";
import {
  formatReviewDate,
  getAdminErrorMessage,
  useAdminAgent,
  useApproveAgent,
  useRejectAgent,
} from "../useAdmin";

function getAgentStatusMeta(status: string): {
  label: string;
  variant: StatusTagVariant;
} {
  switch (status) {
    case "approved":
      return { label: "Approved", variant: "strong" };
    case "rejected":
      return { label: "Rejected", variant: "outline" };
    case "pending":
    default:
      return { label: "Pending review", variant: "neutral" };
  }
}

export function AdminReviewAgentScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, radii, spacing } = useTheme();

  const agentQuery = useAdminAgent(id);
  const approveMutation = useApproveAgent();
  const rejectMutation = useRejectAgent();

  const [reviewNote, setReviewNote] = useState("");
  const [actionError, setActionError] = useState<string | undefined>();
  const [completedDecision, setCompletedDecision] = useState<
    "approved" | "rejected" | null
  >(null);

  const agent = agentQuery.data ?? null;
  const isSubmitting = approveMutation.isPending || rejectMutation.isPending;

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: "/(admin)/approvals",
        params: { tab: "agents" },
      });
    }
  }

  async function handleApprove() {
    if (!agent) {
      return;
    }
    setActionError(undefined);
    try {
      const trimmedNote = reviewNote.trim();
      await approveMutation.mutateAsync({
        agentProfileId: agent.id,
        note: trimmedNote.length > 0 ? trimmedNote : undefined,
      });
      setCompletedDecision("approved");
    } catch (err) {
      setActionError(getAdminErrorMessage(err));
    }
  }

  async function handleReject() {
    if (!agent) {
      return;
    }
    setActionError(undefined);
    try {
      const trimmedNote = reviewNote.trim();
      await rejectMutation.mutateAsync({
        agentProfileId: agent.id,
        note: trimmedNote.length > 0 ? trimmedNote : undefined,
      });
      setCompletedDecision("rejected");
    } catch (err) {
      setActionError(getAdminErrorMessage(err));
    }
  }

  const statusMeta = getAgentStatusMeta(
    completedDecision ?? agent?.status ?? "pending",
  );

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "android" ? "height" : "padding"}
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
          <View style={[styles.topBarLeft, { gap: spacing.sm }]}>
            <Pressable
              testID="admin-review-agent-back"
              accessibilityRole="button"
              accessibilityLabel="Back to approvals"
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
            >
              Review agent
            </AppText>
          </View>

          {agent ? (
            <StatusTag
              testID="admin-review-agent-status"
              label={statusMeta.label}
              variant={statusMeta.variant}
            />
          ) : null}
        </View>

        <ScrollView
          style={styles.flex}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: spacing.pageMargin,
              paddingTop: spacing.lg,
              paddingBottom: spacing.xl,
              gap: spacing.lg,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {agentQuery.isLoading ? (
            <Card
              testID="admin-review-agent-loading"
              style={{ gap: spacing.md }}
            >
              <SkeletonBlock width="65%" height={24} tone="high" />
              <SkeletonBlock width="45%" height={16} />
              <Divider />
              <SkeletonBlock width="80%" height={16} />
              <SkeletonBlock width="60%" height={16} />
              <SkeletonBlock width="50%" height={16} />
            </Card>
          ) : agentQuery.isError ? (
            <ErrorState
              testID="admin-review-agent-error"
              title="Couldn't load application"
              message={getAdminErrorMessage(agentQuery.error)}
              onRetry={() => {
                void agentQuery.refetch();
              }}
            />
          ) : !agent ? (
            <ErrorState
              testID="admin-review-agent-not-found"
              title="Application not found"
              message="This agent application may have been removed or already updated."
              retryLabel="Back to approvals"
              onRetry={goBack}
            />
          ) : completedDecision ? (
            <Card
              testID="admin-review-agent-confirmation"
              padding="lg"
              style={{ gap: spacing.md }}
            >
              <View style={styles.confirmHeader}>
                <AppText variant="headlineMd" color="onSurface">
                  {completedDecision === "approved"
                    ? "Agent approved"
                    : "Application rejected"}
                </AppText>
                <StatusTag
                  label={statusMeta.label}
                  variant={statusMeta.variant}
                />
              </View>
              <AppText variant="bodyMd" color="onSurfaceVariant">
                {completedDecision === "approved"
                  ? `${agent.agentDisplayName ?? "This applicant"} at ${agent.agencyName} can now submit listings and receive Vendor Leads in ${agent.city}.`
                  : `${agent.agentDisplayName ?? "This applicant"}'s application has been marked rejected.`}
              </AppText>
              {reviewNote.trim().length > 0 ? (
                <>
                  <Divider />
                  <View style={{ gap: spacing.xs }}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Note saved
                    </AppText>
                    <AppText variant="bodySm" color="onSurface">
                      {reviewNote.trim()}
                    </AppText>
                  </View>
                </>
              ) : null}
              <Button
                testID="admin-review-agent-done"
                label="Back to approvals"
                onPress={() =>
                  router.replace({
                    pathname: "/(admin)/approvals",
                    params: { tab: "agents" },
                  })
                }
                fullWidth
              />
            </Card>
          ) : (
            <>
              <Card style={{ gap: spacing.md }}>
                <View style={styles.headerRow}>
                  <View style={[styles.flex, { gap: spacing.xs / 2 }]}>
                    <AppText variant="headlineMd" color="onSurface">
                      {agent.agentDisplayName ?? "Unnamed applicant"}
                    </AppText>
                    <AppText variant="bodyMd" color="onSurfaceVariant">
                      {agent.agencyName}
                    </AppText>
                  </View>
                  <StatusTag
                    label={statusMeta.label}
                    variant={statusMeta.variant}
                  />
                </View>

                <Divider />

                <View style={{ gap: spacing.md }}>
                  <View style={{ gap: spacing.xs / 2 }}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Email address
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface">
                      {agent.agentEmail ?? "Not provided"}
                    </AppText>
                  </View>

                  <View style={{ gap: spacing.xs / 2 }}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Operating city
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface">
                      {agent.city}
                    </AppText>
                    <AppText variant="bodySm" color="onSurfaceVariant">
                      Will receive Vendor Leads for this city once approved
                    </AppText>
                  </View>

                  <View style={{ gap: spacing.xs / 2 }}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      RERA registration
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface" tabular>
                      {agent.reraNumber ?? "Not provided"}
                    </AppText>
                    {agent.reraNumber ? (
                      <AppText variant="bodySm" color="onSurfaceVariant">
                        Optional demo field — not verified
                      </AppText>
                    ) : null}
                  </View>

                  <View style={{ gap: spacing.xs / 2 }}>
                    <AppText variant="labelSm" color="onSurfaceVariant">
                      Date applied
                    </AppText>
                    <AppText variant="bodyMd" color="onSurface" tabular>
                      {formatReviewDate(agent.createdAt, true)}
                    </AppText>
                  </View>
                </View>
              </Card>

              {agent.reviewNote ? (
                <Card variant="muted" style={{ gap: spacing.xs }}>
                  <AppText variant="labelSm" color="onSurfaceVariant">
                    Previous review note
                  </AppText>
                  <AppText variant="bodySm" color="onSurface">
                    {agent.reviewNote}
                  </AppText>
                </Card>
              ) : null}

              <Card variant="muted">
                <View style={[styles.infoRow, { gap: spacing.sm }]}>
                  <AppText
                    variant="titleMd"
                    color="onSurfaceVariant"
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {"\u2139"}
                  </AppText>
                  <AppText
                    variant="bodySm"
                    color="onSurfaceVariant"
                    style={styles.flex}
                  >
                    {`Approving grants permission to create and submit listings and receive Vendor Leads in ${agent.city}.`}
                  </AppText>
                </View>
              </Card>

              <InputField
                testID="admin-review-agent-note"
                label="Review note (optional)"
                placeholder="Optional note shown to the applicant if rejected"
                multiline
                value={reviewNote}
                onChangeText={setReviewNote}
                editable={!isSubmitting}
              />

              {actionError ? (
                <ErrorBanner
                  testID="admin-review-agent-action-error"
                  message={actionError}
                  onDismiss={() => setActionError(undefined)}
                />
              ) : null}
            </>
          )}
        </ScrollView>

        {agent && !completedDecision ? (
          <View
            style={[
              styles.decisionBar,
              {
                backgroundColor: colors.surfaceContainerLow,
                borderTopColor: colors.outlineVariant,
                paddingHorizontal: spacing.pageMargin,
                paddingVertical: spacing.md,
              },
            ]}
          >
            <View style={[styles.buttonRow, { gap: spacing.md }]}>
              <Button
                testID="admin-review-agent-reject"
                label="Reject"
                variant="secondary"
                onPress={() => {
                  void handleReject();
                }}
                loading={rejectMutation.isPending}
                disabled={isSubmitting}
                style={styles.flex}
              />
              <Button
                testID="admin-review-agent-approve"
                label="Approve Agent"
                variant="primary"
                onPress={() => {
                  void handleApprove();
                }}
                loading={approveMutation.isPending}
                disabled={isSubmitting}
                style={styles.flex}
              />
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
    minWidth: 0,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
  },
  topBarLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    minWidth: 0,
  },
  backButton: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    flexGrow: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  confirmHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  decisionBar: {
    borderTopWidth: 1,
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
  },
});
