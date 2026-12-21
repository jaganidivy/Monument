import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import type { DemoTopUpAmount, WalletEntry } from "@/data/wallet";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Card,
  Divider,
  EmptyState,
  ErrorBanner,
  ErrorState,
  SkeletonBlock,
} from "@/shared/ui";
import {
  DEMO_TOP_UP_AMOUNTS,
  formatCreditLabel,
  formatSignedCredits,
  formatWalletDate,
  getWalletEntryFallbackNote,
  getWalletEntryTypeLabel,
  getWalletErrorMessage,
  useRequestDemoTopUp,
  useWalletEntries,
  useWalletSummary,
} from "../useWallet";

function WalletStatsSwitch({
  onSelectStats,
}: {
  onSelectStats: () => void;
}) {
  const { colors, radii, spacing } = useTheme();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.switchTrack,
        {
          backgroundColor: colors.surfaceContainer,
          borderColor: colors.outlineVariant,
          borderRadius: radii.full,
          padding: spacing.xs,
          gap: spacing.xs,
        },
      ]}
    >
      <Pressable
        testID="agent-switch-stats"
        accessibilityRole="tab"
        accessibilityLabel="Stats"
        accessibilityState={{ selected: false }}
        onPress={onSelectStats}
        style={({ pressed }) => [
          styles.switchSegment,
          {
            backgroundColor: "transparent",
            borderRadius: radii.full,
            opacity: pressed ? 0.72 : 1,
          },
        ]}
      >
        <AppText variant="labelMd" color="onSurfaceVariant">
          Stats
        </AppText>
      </Pressable>
      <Pressable
        testID="agent-switch-wallet"
        accessibilityRole="tab"
        accessibilityLabel="Wallet"
        accessibilityState={{ selected: true }}
        style={[
          styles.switchSegment,
          {
            backgroundColor: colors.primary,
            borderRadius: radii.full,
          },
        ]}
      >
        <AppText variant="labelMd" color="onPrimary">
          Wallet
        </AppText>
      </Pressable>
    </View>
  );
}

function WalletLedgerRow({ entry }: { entry: WalletEntry }) {
  const { spacing } = useTheme();
  const noteText = entry.note.trim() || getWalletEntryFallbackNote(entry.entryType);
  const typeLabel = getWalletEntryTypeLabel(entry.entryType);
  const dateLabel = formatWalletDate(entry.createdAt);
  const signedAmount = formatSignedCredits(entry.amount);
  const isZero = Math.round(entry.amount) === 0;

  return (
    <View
      testID={`wallet-entry-${entry.id}`}
      accessibilityLabel={`${noteText}, ${signedAmount} credits, ${dateLabel}`}
      style={[
        styles.ledgerRow,
        {
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md + 2,
          gap: spacing.md,
        },
      ]}
    >
      <View style={[styles.flex1, { gap: 2 }]}>
        <AppText variant="bodyMd" color="onSurface">
          {noteText}
        </AppText>
        <AppText variant="labelSm" color="onSurfaceVariant" tabular>
          {dateLabel} · {typeLabel}
        </AppText>
      </View>

      <View style={styles.amountBlock}>
        <AppText
          variant="titleMd"
          color={isZero ? "onSurfaceVariant" : "onSurface"}
          tabular
          align="right"
        >
          {signedAmount}
        </AppText>
        <AppText
          variant="labelSm"
          color="onSurfaceVariant"
          align="right"
        >
          {Math.abs(Math.round(entry.amount)) === 1 ? "credit" : "credits"}
        </AppText>
      </View>
    </View>
  );
}

export function AgentWalletScreen() {
  const router = useRouter();
  const { colors, isDark, radii, spacing } = useTheme();
  const summaryQuery = useWalletSummary();
  const entriesQuery = useWalletEntries();
  const topUpMutation = useRequestDemoTopUp();

  const [feedback, setFeedback] = useState<{
    tone: "neutral" | "error";
    message: string;
  } | null>(null);

  const isLoading = summaryQuery.isLoading || entriesQuery.isLoading;
  const isRefetching = summaryQuery.isRefetching || entriesQuery.isRefetching;
  const error = summaryQuery.error ?? entriesQuery.error ?? null;
  const summary = summaryQuery.data;
  const entries = entriesQuery.data ?? [];

  const balance = summary?.balance ?? 0;
  const leadCost = summary?.leadCost ?? 5;
  const totalAdded = summary?.totalCreditsAdded ?? 0;
  const totalCharged = summary?.totalCreditsCharged ?? 0;

  // Keeps the balance hero card dark and high-contrast in both OS themes.
  const heroBg = isDark ? colors.surfaceContainer : colors.inverseSurface;
  const heroBorder = isDark ? colors.outlineVariant : colors.outline;
  const heroTextColor = isDark ? "onSurface" : "inverseOnSurface";
  const heroMutedColor = isDark ? "onSurfaceVariant" : "warmTaupe";
  const heroSpinnerColor = isDark ? colors.onSurface : colors.inverseOnSurface;

  function goToStats() {
    router.replace("/(agent)/stats");
  }

  async function refreshAll() {
    await Promise.all([summaryQuery.refetch(), entriesQuery.refetch()]);
  }

  async function handleDemoTopUp(amount: DemoTopUpAmount) {
    setFeedback(null);
    try {
      const result = await topUpMutation.mutateAsync(amount);
      setFeedback({
        tone: "neutral",
        message: `Added ${result.amountAdded} simulated credits. New balance: ${formatCreditLabel(
          result.newBalance,
        )}.`,
      });
    } catch (err) {
      setFeedback({
        tone: "error",
        message: getWalletErrorMessage(err),
      });
    }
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
            Agent wallet · Demo data
          </AppText>
          <AppText
            variant="displayLgMobile"
            color="onBackground"
            accessibilityRole="header"
          >
            Performance & wallet
          </AppText>
        </View>

        <WalletStatsSwitch onSelectStats={goToStats} />
      </View>

      {isLoading ? (
        <ScrollView
          testID="agent-wallet-loading"
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xl,
            gap: spacing.lg,
          }}
        >
          <SkeletonBlock height={240} borderRadius={radii.md} tone="high" />
          <SkeletonBlock height={16} width="40%" borderRadius={radii.sm} />
          <SkeletonBlock height={200} borderRadius={radii.md} />
        </ScrollView>
      ) : error ? (
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.md,
          }}
        >
          <ErrorState
            testID="agent-wallet-error"
            title="Couldn't load your wallet"
            message={getWalletErrorMessage(error)}
            onRetry={() => {
              void refreshAll();
            }}
          />
        </View>
      ) : (
        <ScrollView
          testID="agent-wallet-scroll"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refreshAll();
              }}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.sm,
            paddingBottom: spacing.section,
            gap: spacing.xl,
          }}
        >
          <View
            testID="agent-wallet-hero"
            style={[
              styles.heroCard,
              {
                backgroundColor: heroBg,
                borderColor: heroBorder,
                borderRadius: radii.md,
                padding: spacing.pageMargin,
                gap: spacing.md,
              },
            ]}
          >
            <View style={[styles.heroTopRow, { gap: spacing.sm }]}>
              <AppText variant="labelSm" color={heroMutedColor} uppercase>
                Available balance
              </AppText>
              <View
                testID="agent-wallet-demo-tag"
                style={[
                  styles.heroTag,
                  {
                    borderColor: heroBorder,
                    borderRadius: radii.full,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                  },
                ]}
              >
                <AppText variant="labelSm" color={heroMutedColor} numberOfLines={1}>
                  Simulated credits · Demo only
                </AppText>
              </View>
            </View>

            <View style={{ gap: spacing.xs }}>
              <AppText
                testID="agent-wallet-balance"
                variant="displayLgMobile"
                color={heroTextColor}
                tabular
              >
                {formatCreditLabel(balance)}
              </AppText>
              <AppText variant="labelMd" color={heroMutedColor} tabular>
                {totalAdded} added · {totalCharged} used
              </AppText>
            </View>

            <View style={{ gap: spacing.xs }}>
              <AppText variant="bodySm" color={heroMutedColor}>
                {leadCost} simulated credits per billable lead. Balance never
                goes negative — unpaid leads are still delivered.
              </AppText>
              <AppText variant="labelSm" color={heroMutedColor}>
                Entries are append-only and cannot be edited or deleted.
              </AppText>
            </View>

            <View style={{ gap: spacing.sm, paddingTop: spacing.xs }}>
              <AppText variant="labelSm" color={heroMutedColor} uppercase>
                Simulated demo top-up
              </AppText>
              <View style={[styles.topUpRow, { gap: spacing.sm }]}>
                {DEMO_TOP_UP_AMOUNTS.map((amount) => {
                  const isBusy =
                    topUpMutation.isPending &&
                    topUpMutation.variables === amount;
                  return (
                    <Pressable
                      key={amount}
                      testID={`wallet-topup-${amount}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Add ${amount} simulated demo credits`}
                      accessibilityState={{
                        disabled: topUpMutation.isPending,
                        busy: isBusy,
                      }}
                      disabled={topUpMutation.isPending}
                      onPress={() => {
                        void handleDemoTopUp(amount);
                      }}
                      style={({ pressed }) => [
                        styles.topUpButton,
                        {
                          borderColor: heroBorder,
                          borderRadius: radii.full,
                          paddingHorizontal: spacing.md,
                          opacity: topUpMutation.isPending
                            ? 0.55
                            : pressed
                              ? 0.78
                              : 1,
                        },
                      ]}
                    >
                      {isBusy ? (
                        <ActivityIndicator
                          size="small"
                          color={heroSpinnerColor}
                        />
                      ) : (
                        <AppText
                          variant="labelMd"
                          color={heroTextColor}
                          tabular
                          numberOfLines={1}
                        >
                          +{amount} credits
                        </AppText>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {feedback ? (
            <ErrorBanner
              testID="agent-wallet-feedback"
              tone={feedback.tone}
              message={feedback.message}
              onDismiss={() => setFeedback(null)}
            />
          ) : null}

          <View style={{ gap: spacing.md }}>
            <View style={[styles.sectionHeader, { gap: spacing.sm }]}>
              <AppText variant="labelSm" color="onSurfaceVariant" uppercase>
                Credit ledger
              </AppText>
              <AppText variant="labelSm" color="onSurfaceVariant" tabular>
                {entries.length} {entries.length === 1 ? "entry" : "entries"}
              </AppText>
            </View>

            {entries.length === 0 ? (
              <EmptyState
                testID="agent-wallet-ledger-empty"
                title="No credit activity yet."
                message="Simulated demo top-ups and lead charges will appear in this append-only ledger."
              />
            ) : (
              <Card
                testID="agent-wallet-ledger"
                padding="none"
                style={{ width: "100%" }}
              >
                {entries.map((entry, index) => (
                  <View key={entry.id}>
                    {index > 0 ? <Divider /> : null}
                    <WalletLedgerRow entry={entry} />
                  </View>
                ))}
              </Card>
            )}
          </View>

          <AppText variant="bodySm" color="onSurfaceVariant" align="center">
            Simulated credit ledger is illustrative demo data.
          </AppText>
        </ScrollView>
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
  switchTrack: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  switchSegment: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCard: {
    borderWidth: 1,
  },
  heroTopRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroTag: {
    borderWidth: 1,
  },
  topUpRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  topUpButton: {
    minHeight: 48,
    minWidth: 48,
    flexGrow: 1,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ledgerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  amountBlock: {
    flexShrink: 0,
    alignItems: "flex-end",
  },
  flex1: {
    flex: 1,
    minWidth: 0,
  },
});
