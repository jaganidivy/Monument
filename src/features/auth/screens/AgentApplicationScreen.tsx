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
import { useRouter } from "expo-router";
import { MARKET_CITIES, type MarketCity } from "@/shared/constants";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Chip,
  Divider,
  ErrorBanner,
  ErrorState,
  InputField,
  SignInGate,
  SkeletonBlock,
  StatusTag,
} from "@/shared/ui";
import {
  getAuthErrorMessage,
  useAuthState,
  useSignOut,
  useSubmitAgentApplication,
} from "../useAuth";

function isMarketCity(value: string): value is MarketCity {
  return (MARKET_CITIES as readonly string[]).includes(value);
}

export function AgentApplicationScreen() {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();
  const authQuery = useAuthState();
  const submitApplication = useSubmitAgentApplication();
  const signOutMutation = useSignOut();

  const existingApp = authQuery.data?.agentApplication ?? null;

  const [showReapplyForm, setShowReapplyForm] = useState(false);
  const [agencyName, setAgencyName] = useState("");
  const [city, setCity] = useState<MarketCity>(MARKET_CITIES[0]);
  const [reraNumber, setReraNumber] = useState("");
  const [agencyError, setAgencyError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();

  function handleStartReapply() {
    if (existingApp) {
      setAgencyName(existingApp.agencyName);
      setCity(isMarketCity(existingApp.city) ? existingApp.city : MARKET_CITIES[0]);
      setReraNumber(existingApp.reraNumber ?? "");
    }
    setAgencyError(undefined);
    setFormError(undefined);
    setShowReapplyForm(true);
  }

  async function handleSubmit() {
    setFormError(undefined);
    const trimmedAgency = agencyName.trim();
    if (trimmedAgency.length < 2) {
      setAgencyError("Enter your agency or brokerage name.");
      return;
    }
    setAgencyError(undefined);

    try {
      await submitApplication.mutateAsync({
        agencyName: trimmedAgency,
        city,
        reraNumber: reraNumber.trim() ? reraNumber.trim() : undefined,
      });
      setShowReapplyForm(false);
    } catch (err) {
      setFormError(getAuthErrorMessage(err));
    }
  }

  async function handleSignOut() {
    try {
      await signOutMutation.mutateAsync();
      router.replace("/(auth)/sign-in");
    } catch (err) {
      setFormError(getAuthErrorMessage(err));
    }
  }

  const displayName = authQuery.data?.profile?.displayName ?? authQuery.data?.email ?? "Applicant";

  function renderBody() {
    if (authQuery.isLoading) {
      return (
        <View style={{ gap: spacing.lg }}>
          <SkeletonBlock width="70%" height={24} tone="high" />
          <SkeletonBlock width="100%" height={48} />
          <SkeletonBlock width="100%" height={48} />
          <SkeletonBlock width="100%" height={48} borderRadius={radii.full} />
        </View>
      );
    }

    if (authQuery.isError) {
      return (
        <ErrorState
          testID="agent-application-error-state"
          title="Could not load application"
          message={getAuthErrorMessage(authQuery.error)}
          onRetry={() => {
            void authQuery.refetch();
          }}
        />
      );
    }

    if (!authQuery.data?.userId) {
      return (
        <SignInGate
          testID="agent-application-signin-gate"
          mode="inline"
          reason="custom"
          title="Sign in to apply as an agent"
          description="Create a free demo account first, then submit your agency details for administrator review."
          onSignIn={() => router.replace("/(auth)/sign-in")}
          onCreateAccount={() => router.replace("/(auth)/sign-up")}
        />
      );
    }

    if (existingApp && !showReapplyForm) {
      if (existingApp.status === "approved") {
        return (
          <View style={{ gap: spacing.lg }}>
            <Card testID="agent-app-approved-card" padding="lg" style={{ gap: spacing.md }}>
              <View style={styles.cardHeaderRow}>
                <AppText variant="headlineMd" color="onSurface">
                  Agency approved
                </AppText>
                <StatusTag label="Approved" variant="strong" />
              </View>
              <AppText variant="bodyMd" color="onSurfaceVariant">
                Your professional agency account is active. You can now manage
                listings and receive leads.
              </AppText>
              <Divider />
              <View style={{ gap: spacing.xs }}>
                <AppText variant="labelMd" color="onSurfaceVariant">
                  Approved agency
                </AppText>
                <AppText variant="bodyMd" color="onSurface">
                  {`${displayName} · ${existingApp.agencyName}`}
                </AppText>
                <AppText variant="bodySm" color="onSurfaceVariant">
                  {existingApp.reraNumber
                    ? `${existingApp.city} · Demo RERA: ${existingApp.reraNumber}`
                    : `Primary city: ${existingApp.city}`}
                </AppText>
              </View>
            </Card>

            <Button
              testID="agent-app-open-workspace"
              label="Open agent workspace"
              onPress={() => router.replace("/(agent)")}
              fullWidth
            />
          </View>
        );
      }

      if (existingApp.status === "pending") {
        return (
          <View style={{ gap: spacing.lg }}>
            <Card testID="agent-app-pending-card" padding="lg" style={{ gap: spacing.md }}>
              <View style={styles.cardHeaderRow}>
                <AppText variant="headlineMd" color="onSurface">
                  Application under review
                </AppText>
                <StatusTag label="Pending" variant="neutral" />
              </View>
              <AppText variant="bodyMd" color="onSurfaceVariant">
                Publishing unlocks once an administrator approves your agency
                account.
              </AppText>
              <Divider />
              <View style={{ gap: spacing.xs }}>
                <AppText variant="labelMd" color="onSurfaceVariant">
                  Submitted details
                </AppText>
                <AppText variant="bodyMd" color="onSurface">
                  {`${displayName} · ${existingApp.agencyName}`}
                </AppText>
                <AppText variant="bodySm" color="onSurfaceVariant">
                  {`Primary city: ${existingApp.city}`}
                </AppText>
                {existingApp.reraNumber ? (
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    {`Demo RERA: ${existingApp.reraNumber} (not verified)`}
                  </AppText>
                ) : null}
              </View>
            </Card>

            {formError ? (
              <ErrorBanner
                testID="agent-app-error"
                message={formError}
                onDismiss={() => setFormError(undefined)}
              />
            ) : null}

            <Button
              testID="agent-app-refresh"
              label="Refresh status"
              onPress={() => {
                void authQuery.refetch();
              }}
              loading={authQuery.isFetching}
              fullWidth
            />

            <Button
              testID="agent-app-sign-out"
              label="Sign out"
              variant="secondary"
              onPress={() => {
                void handleSignOut();
              }}
              loading={signOutMutation.isPending}
              fullWidth
            />
          </View>
        );
      }

      return (
        <View style={{ gap: spacing.lg }}>
          <View
            testID="agent-app-rejected-card"
            style={[
              styles.rejectedCard,
              {
                backgroundColor: colors.errorContainer,
                borderColor: colors.outlineVariant,
                borderRadius: radii.md,
                padding: spacing.pageMargin,
                gap: spacing.md,
              },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <AppText variant="headlineMd" color="onErrorContainer">
                Application not approved
              </AppText>
              <StatusTag label="Rejected" variant="outline" />
            </View>
            <AppText variant="bodyMd" color="onErrorContainer">
              {existingApp.reviewNote
                ? `Reviewer note: ${existingApp.reviewNote}`
                : "Please review your agency name and primary operating city, then apply again."}
            </AppText>
          </View>

          {formError ? (
            <ErrorBanner
              testID="agent-app-error"
              message={formError}
              onDismiss={() => setFormError(undefined)}
            />
          ) : null}

          <Button
            testID="agent-app-reapply"
            label="Re-apply"
            onPress={handleStartReapply}
            fullWidth
          />

          <Button
            testID="agent-app-sign-out"
            label="Sign out"
            variant="secondary"
            onPress={() => {
              void handleSignOut();
            }}
            loading={signOutMutation.isPending}
            fullWidth
          />
        </View>
      );
    }

    return (
      <View style={{ gap: spacing.lg }}>
        <AppText variant="bodyMd" color="onSurfaceVariant">
          Only approved professional agencies and advisors can publish listings
          on Monument.
        </AppText>

        <InputField
          testID="agent-app-display-name"
          label="Applicant"
          value={displayName}
          editable={false}
          helperText="To change your name, edit it from your Account screen."
        />

        <InputField
          testID="agent-app-agency-name"
          label="Agency or brokerage name"
          required
          placeholder="Enter agency name"
          value={agencyName}
          onChangeText={(text) => {
            setAgencyName(text);
            if (agencyError) setAgencyError(undefined);
            if (formError) setFormError(undefined);
          }}
          error={agencyError}
          editable={!submitApplication.isPending}
        />

        <View style={{ gap: spacing.sm }}>
          <AppText variant="labelMd" color="onSurfaceVariant">
            Primary operating city *
          </AppText>
          <View style={[styles.chipWrap, { gap: spacing.sm }]}>
            {MARKET_CITIES.map((marketCity) => (
              <Chip
                key={marketCity}
                testID={`agent-app-city-${marketCity.toLowerCase().replace(/\s+/g, "-")}`}
                label={marketCity}
                selected={city === marketCity}
                onPress={() => setCity(marketCity)}
                disabled={submitApplication.isPending}
              />
            ))}
          </View>
        </View>

        <InputField
          testID="agent-app-rera"
          label="RERA registration number (optional)"
          placeholder="e.g. MAHA-DEMO-001"
          helperText="Optional — unvalidated demo text for display only."
          value={reraNumber}
          onChangeText={setReraNumber}
          autoCapitalize="characters"
          editable={!submitApplication.isPending}
        />

        {formError ? (
          <ErrorBanner
            testID="agent-app-error"
            message={formError}
            onDismiss={() => setFormError(undefined)}
          />
        ) : null}

        <Button
          testID="agent-app-submit"
          label="Submit application"
          onPress={() => {
            void handleSubmit();
          }}
          loading={submitApplication.isPending}
          fullWidth
        />

        {showReapplyForm ? (
          <Button
            testID="agent-app-cancel-reapply"
            label="Cancel"
            variant="ghost"
            onPress={() => setShowReapplyForm(false)}
            disabled={submitApplication.isPending}
            fullWidth
          />
        ) : null}
      </View>
    );
  }

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "android" ? "height" : "padding"}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: spacing.pageMargin,
              paddingTop: spacing.md,
              paddingBottom: spacing.xl,
              gap: spacing.xl,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ gap: spacing.lg }}>
            <View style={[styles.topBar, { gap: spacing.md }]}>
              <Pressable
                testID="agent-app-back"
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={() => {
                  if (router.canGoBack()) {
                    router.back();
                  } else {
                    router.replace("/(buyer)/account");
                  }
                }}
                style={({ pressed }) => [
                  styles.backButton,
                  {
                    backgroundColor: colors.surfaceContainerLow,
                    borderColor: colors.outlineVariant,
                    borderRadius: radii.full,
                    opacity: pressed ? 0.78 : 1,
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
              >
                Agent application
              </AppText>
            </View>
            <Divider />
          </View>

          <View style={styles.flex}>{renderBody()}</View>

          <AppText
            variant="labelMd"
            color="onSurfaceVariant"
            align="center"
          >
            Demo verification workflow — Monument Estates
          </AppText>
        </ScrollView>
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
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "space-between",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  rejectedCard: {
    borderWidth: 1,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
});
