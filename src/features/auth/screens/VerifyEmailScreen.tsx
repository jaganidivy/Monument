import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useTheme } from "@/shared/theme";
import { AppText, Button, Card, ErrorBanner, Wordmark } from "@/shared/ui";
import {
  getAuthErrorMessage,
  getRoleHomeRoute,
  useAuthState,
  useResendVerification,
} from "../useAuth";

const RESEND_COOLDOWN_SECONDS = 30;

function EnvelopeMark() {
  const { colors, radii } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.iconBadge,
        {
          backgroundColor: colors.surfaceContainer,
          borderColor: colors.outlineVariant,
          borderRadius: radii.full,
        },
      ]}
    >
      <View
        style={[
          styles.envelopeBody,
          {
            borderColor: colors.onSurface,
            borderRadius: 3,
          },
        ]}
      >
        <View
          style={[
            styles.envelopeFlap,
            {
              borderColor: colors.onSurface,
            },
          ]}
        />
      </View>
    </View>
  );
}

export function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; next?: string }>();
  const { colors, fonts, spacing } = useTheme();

  const authQuery = useAuthState();
  const resend = useResendVerification();

  const [cooldown, setCooldown] = useState(0);
  const [statusNote, setStatusNote] = useState<string | undefined>();
  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) {
      return;
    }
    const timer = setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const emailAddress = authQuery.data?.email ?? params.email ?? "";
  const isVerified = authQuery.data?.isEmailVerified ?? false;

  async function handleCheckStatus() {
    setErrorMessage(undefined);
    setStatusNote(undefined);
    setIsChecking(true);
    try {
      const result = await authQuery.refetch();
      if (result.error) {
        setErrorMessage(getAuthErrorMessage(result.error));
        return;
      }

      const nextState = result.data;
      if (nextState?.isEmailVerified) {
        if (params.next === "agent-application") {
          router.replace("/(auth)/agent-application");
          return;
        }
        router.replace(getRoleHomeRoute(nextState.profile?.role ?? "buyer"));
        return;
      }

      setStatusNote(
        "Your email is not verified yet. Open the confirmation link in your inbox, then check again.",
      );
    } finally {
      setIsChecking(false);
    }
  }

  async function handleResend() {
    if (!emailAddress) {
      setErrorMessage("Sign in first so we know which email to confirm.");
      return;
    }
    setErrorMessage(undefined);
    setStatusNote(undefined);
    try {
      await resend.mutateAsync(emailAddress);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStatusNote(
        `Confirmation email sent to ${emailAddress}. Wait ${RESEND_COOLDOWN_SECONDS} seconds before resending.`,
      );
    } catch (err) {
      setErrorMessage(getAuthErrorMessage(err));
    }
  }

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xl,
            gap: spacing.xl,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.wordmarkRow}>
          <Wordmark size="compact" />
        </View>

        <View style={{ gap: spacing.lg }}>
          <EnvelopeMark />

          <View style={{ gap: spacing.sm }}>
            <AppText
              variant="displayLgMobile"
              color="onBackground"
              accessibilityRole="header"
            >
              {"Verify your "}
              <AppText
                variant="displayLgMobile"
                color="onBackground"
                italic
                style={{ fontFamily: fonts.displayItalic }}
              >
                email
              </AppText>
            </AppText>
            <AppText variant="bodyMd" color="onSurfaceVariant">
              {emailAddress ? (
                <>
                  {"We sent a confirmation link to "}
                  <AppText variant="bodyMd" color="onSurface" weight="medium">
                    {emailAddress}
                  </AppText>
                  {". Open the link in your inbox to verify your account."}
                </>
              ) : (
                "Open the confirmation link sent to your inbox to verify your account."
              )}
            </AppText>
          </View>

          <Card variant="default" padding="md">
            <AppText variant="bodySm" color="onSurfaceVariant">
              You can still browse residences and send inquiries before
              verifying. Unverified inquiries are marked as unverified and
              non-billable for agencies until your email is confirmed.
            </AppText>
          </Card>

          {authQuery.isError ? (
            <ErrorBanner
              testID="verify-email-load-error"
              message={getAuthErrorMessage(authQuery.error)}
            />
          ) : null}

          {errorMessage ? (
            <ErrorBanner
              testID="verify-email-error"
              message={errorMessage}
              onDismiss={() => setErrorMessage(undefined)}
            />
          ) : null}

          {statusNote ? (
            <ErrorBanner
              testID="verify-email-status-note"
              tone="neutral"
              message={statusNote}
            />
          ) : null}

          <View style={{ gap: spacing.md }}>
            <Button
              testID="verify-email-check"
              label={
                isVerified
                  ? "Continue to Monument"
                  : "I have verified my email"
              }
              onPress={() => {
                void handleCheckStatus();
              }}
              loading={isChecking}
              fullWidth
            />

            <Button
              testID="verify-email-resend"
              label={
                cooldown > 0
                  ? `Resend available in ${cooldown}s`
                  : "Resend confirmation email"
              }
              variant="secondary"
              onPress={() => {
                void handleResend();
              }}
              loading={resend.isPending}
              disabled={cooldown > 0 || isChecking}
              fullWidth
            />
          </View>
        </View>

        <View style={styles.footer}>
          <Pressable
            testID="verify-email-continue-browsing"
            accessibilityRole="button"
            accessibilityLabel="Continue browsing"
            onPress={() => router.replace("/(buyer)")}
            style={styles.footerLink}
          >
            <AppText
              variant="labelLg"
              color="onSurfaceVariant"
              style={{ textDecorationLine: "underline" }}
            >
              Continue browsing
            </AppText>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "space-between",
  },
  wordmarkRow: {
    alignItems: "flex-start",
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  envelopeBody: {
    width: 20,
    height: 14,
    borderWidth: 1.5,
    overflow: "hidden",
    alignItems: "center",
  },
  envelopeFlap: {
    width: 14,
    height: 14,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    transform: [{ rotate: "45deg" }, { translateY: -8 }],
  },
  footer: {
    alignItems: "center",
  },
  footerLink: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
});
