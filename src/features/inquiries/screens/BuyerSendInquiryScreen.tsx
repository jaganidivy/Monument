import { useMemo, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { LEAD_DUPLICATE_WINDOW_DAYS } from "@/shared/constants";
import { formatPrice } from "@/shared/format";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorBanner,
  ErrorState,
  InputField,
  SignInGate,
  SkeletonBlock,
  StatusTag,
} from "@/shared/ui";
import type { SubmitInquiryResult } from "@/data/inquiries";
import {
  getInquiryErrorMessage,
  useInquiryAuthState,
  useInquiryListingSummary,
  useSubmitInquiry,
} from "../useInquiries";

const MIN_MESSAGE_LENGTH = 10;

const INTENT_OPTIONS = [
  "Request private viewing",
  "Ask for floor plan",
  "Confirm availability",
] as const;

function formatSentTimestamp(date: Date): string {
  try {
    const formattedDate = new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);
    const formattedTime = new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(date)
      .toUpperCase();
    return `Sent ${formattedDate} · ${formattedTime}`;
  } catch {
    return "Sent just now";
  }
}

export function BuyerSendInquiryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const listingId = Array.isArray(id) ? id[0] : id;
  const trimmedListingId = listingId?.trim() ?? "";

  const { colors, radii, spacing } = useTheme();
  const authQuery = useInquiryAuthState();
  const isSignedIn = Boolean(authQuery.data?.userId);

  const listingQuery = useInquiryListingSummary(
    trimmedListingId.length > 0 ? trimmedListingId : undefined,
  );
  const submitMutation = useSubmitInquiry();

  const [selectedIntents, setSelectedIntents] = useState<string[]>([
    INTENT_OPTIONS[0],
  ]);
  const [message, setMessage] = useState("");
  const [messageError, setMessageError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [result, setResult] = useState<SubmitInquiryResult | null>(null);
  const [sentAt, setSentAt] = useState<Date | null>(null);

  const listing = listingQuery.data;
  const auth = authQuery.data;

  const senderSummary = useMemo(() => {
    const name = auth?.profile?.displayName?.trim();
    const email = auth?.email?.trim() ?? auth?.profile?.email?.trim();
    if (name && email) {
      return `${name} · ${email}`;
    }
    return name || email || "Signed-in buyer";
  }, [auth?.email, auth?.profile?.displayName, auth?.profile?.email]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (trimmedListingId) {
      router.replace(
        `/(buyer)/listings/${encodeURIComponent(trimmedListingId)}` as Href,
      );
    } else {
      router.replace("/(buyer)");
    }
  };

  const toggleIntent = (intent: string) => {
    setSelectedIntents((prev) =>
      prev.includes(intent)
        ? prev.filter((item) => item !== intent)
        : [...prev, intent],
    );
  };

  const handleSubmit = async () => {
    setFormError(undefined);
    const trimmedMessage = message.trim();

    if (!trimmedListingId) {
      setFormError("This residence link is incomplete. Please go back and retry.");
      return;
    }

    if (trimmedMessage.length < MIN_MESSAGE_LENGTH) {
      setMessageError(
        `Please enter at least ${MIN_MESSAGE_LENGTH} characters describing your inquiry.`,
      );
      return;
    }

    setMessageError(undefined);

    const outgoingMessage =
      selectedIntents.length > 0
        ? `Interested in: ${selectedIntents.join(", ")}.\n\n${trimmedMessage}`
        : trimmedMessage;

    try {
      const response = await submitMutation.mutateAsync({
        listingId: trimmedListingId,
        message: outgoingMessage,
      });
      setResult(response);
      setSentAt(new Date());
    } catch (err) {
      setFormError(getInquiryErrorMessage(err));
    }
  };

  const header = (
    <View
      style={[
        styles.header,
        {
          borderBottomColor: colors.outlineVariant,
          paddingHorizontal: spacing.pageMargin,
          paddingTop: spacing.md,
          paddingBottom: spacing.md,
          gap: spacing.md,
        },
      ]}
    >
      <Pressable
        testID="buyer-inquire-close"
        accessibilityRole="button"
        accessibilityLabel="Close send inquiry"
        onPress={handleBack}
        style={({ pressed }) => [
          styles.closeButton,
          {
            borderRadius: radii.full,
            backgroundColor: colors.surfaceContainerLow,
            borderColor: colors.outlineVariant,
            opacity: pressed ? 0.78 : 1,
          },
        ]}
      >
        <AppText
          variant="titleMd"
          color="onSurface"
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {"\u00D7"}
        </AppText>
      </Pressable>
      <AppText
        variant="headlineMd"
        color="onSurface"
        accessibilityRole="header"
        style={styles.flex1}
      >
        Send inquiry
      </AppText>
    </View>
  );

  if (!trimmedListingId) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        {header}
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.xl,
          }}
        >
          <EmptyState
            testID="buyer-inquire-missing-listing"
            title="Residence not found"
            message="Return to the listing and try sending your inquiry again."
            actionLabel="Back to residences"
            onAction={() => router.replace("/(buyer)")}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (authQuery.isLoading) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        {header}
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
            gap: spacing.lg,
          }}
        >
          <SkeletonBlock height={88} borderRadius={radii.md} tone="high" />
          <SkeletonBlock height={68} borderRadius={radii.md} tone="default" />
          <SkeletonBlock height={140} borderRadius={radii.default} tone="default" />
          <SkeletonBlock height={48} borderRadius={radii.full} tone="high" />
        </View>
      </SafeAreaView>
    );
  }

  if (authQuery.isError) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        {header}
        <View
          style={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.xl,
          }}
        >
          <ErrorState
            testID="buyer-inquire-auth-error"
            title="Couldn't check your account"
            message={getInquiryErrorMessage(authQuery.error)}
            onRetry={() => {
              void authQuery.refetch();
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!isSignedIn) {
    return (
      <SafeAreaView
        edges={["top", "bottom"]}
        style={[styles.safe, { backgroundColor: colors.background }]}
      >
        {header}
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.xl,
            paddingBottom: spacing.xl,
            gap: spacing.lg,
          }}
          showsVerticalScrollIndicator={false}
        >
          {listing ? (
            <Card padding="sm" style={styles.listingSummaryRow}>
              {listing.coverThumbUrl || listing.coverPhotoUrl ? (
                <Image
                  source={{
                    uri: listing.coverThumbUrl ?? listing.coverPhotoUrl ?? "",
                  }}
                  accessibilityLabel={listing.title}
                  style={[
                    styles.thumb,
                    {
                      borderRadius: radii.sm,
                      backgroundColor: colors.surfaceContainer,
                    },
                  ]}
                />
              ) : (
                <View
                  style={[
                    styles.thumb,
                    styles.thumbPlaceholder,
                    {
                      borderRadius: radii.sm,
                      backgroundColor: colors.surfaceContainer,
                      borderColor: colors.outlineVariant,
                    },
                  ]}
                >
                  <AppText variant="headlineSm" color="onSurfaceVariant">
                    M
                  </AppText>
                </View>
              )}
              <View style={[styles.flex1, { gap: spacing.xs }]}>
                <AppText variant="headlineSm" color="onSurface" numberOfLines={1}>
                  {listing.title}
                </AppText>
                <AppText
                  variant="bodySm"
                  color="onSurfaceVariant"
                  tabular
                  numberOfLines={1}
                >
                  {listing.locality}, {listing.city} ·{" "}
                  {formatPrice(listing.priceRupees, {
                    priceHidden: listing.priceHidden,
                  })}
                </AppText>
              </View>
            </Card>
          ) : null}

          <SignInGate
            testID="buyer-inquire-sign-in-gate"
            mode="inline"
            reason="inquiry"
            title="Sign in to inquire"
            description="Sign in or create an account so verified agencies can respond to your request."
            dismissLabel="Cancel"
            onSignIn={() => router.push("/(auth)/sign-in")}
            onCreateAccount={() => router.push("/(auth)/sign-up")}
            onDismiss={handleBack}
          />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      {header}
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === "android" ? "height" : "padding"}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.pageMargin,
            paddingTop: spacing.lg,
            paddingBottom: spacing.section,
            gap: spacing.lg,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {result ? (
            <Card
              testID="buyer-inquire-confirmation"
              padding="lg"
              style={{ gap: spacing.lg }}
            >
              <View
                style={[
                  styles.checkBadge,
                  {
                    borderRadius: radii.full,
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                  },
                ]}
              >
                <AppText
                  variant="headlineSm"
                  color="onSurface"
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                >
                  {"\u2713"}
                </AppText>
              </View>

              <View style={{ gap: spacing.xs }}>
                <AppText
                  variant="headlineMd"
                  color="onSurface"
                  accessibilityRole="header"
                >
                  Inquiry sent
                </AppText>
                <AppText variant="bodyMd" color="onSurfaceVariant">
                  Your request for{" "}
                  <AppText variant="bodyMd" color="onSurface" weight="medium">
                    {listing?.title ?? "this residence"}
                  </AppText>
                  {listing?.agencyName ? (
                    <>
                      {" has been delivered to "}
                      <AppText variant="bodyMd" color="onSurface" weight="medium">
                        {listing.agencyName}
                      </AppText>
                      {"."}
                    </>
                  ) : (
                    " has been delivered to the listing agency."
                  )}
                </AppText>
                {sentAt ? (
                  <AppText variant="bodySm" color="onSurfaceVariant" tabular>
                    {formatSentTimestamp(sentAt)}
                  </AppText>
                ) : null}
              </View>

              <View style={[styles.tagRow, { gap: spacing.sm }]}>
                <StatusTag
                  testID="buyer-inquire-result-verified-tag"
                  label={
                    result.isEmailVerified ? "Verified email" : "Unverified email"
                  }
                  variant={result.isEmailVerified ? "outline" : "neutral"}
                />
                {result.isDuplicate ? (
                  <StatusTag
                    testID="buyer-inquire-result-duplicate-tag"
                    label={`Duplicate within ${LEAD_DUPLICATE_WINDOW_DAYS} days`}
                    variant="muted"
                  />
                ) : null}
              </View>

              {result.isDuplicate ? (
                <AppText variant="bodySm" color="onSurfaceVariant">
                  Because you inquired on this residence within the last{" "}
                  {LEAD_DUPLICATE_WINDOW_DAYS} days, your message was delivered
                  marked as a duplicate.
                </AppText>
              ) : null}

              {!result.isEmailVerified ? (
                <AppText variant="bodySm" color="onSurfaceVariant">
                  Your message was delivered marked as unverified. Verify your
                  email address so future inquiries carry verified status.
                </AppText>
              ) : null}

              <View style={{ gap: spacing.sm, paddingTop: spacing.xs }}>
                <Button
                  testID="buyer-inquire-view-my-inquiries"
                  label="View my inquiries"
                  variant="primary"
                  fullWidth
                  onPress={() => router.replace("/(buyer)/inquiries")}
                />
                <Button
                  testID="buyer-inquire-back-to-listing"
                  label="Back to listing"
                  variant="secondary"
                  fullWidth
                  onPress={handleBack}
                />
              </View>
            </Card>
          ) : (
            <>
              {listingQuery.isLoading ? (
                <SkeletonBlock height={88} borderRadius={radii.md} tone="high" />
              ) : listingQuery.isError ? (
                <ErrorBanner
                  testID="buyer-inquire-listing-error"
                  tone="neutral"
                  message="Couldn't load the listing summary. You can still send your inquiry below."
                  dismissLabel="Retry"
                  onDismiss={() => {
                    void listingQuery.refetch();
                  }}
                />
              ) : listing ? (
                <Card
                  testID="buyer-inquire-listing-summary"
                  padding="sm"
                  style={[styles.listingSummaryRow, { gap: spacing.md }]}
                >
                  {listing.coverThumbUrl || listing.coverPhotoUrl ? (
                    <Image
                      source={{
                        uri:
                          listing.coverThumbUrl ?? listing.coverPhotoUrl ?? "",
                      }}
                      accessibilityLabel={listing.title}
                      style={[
                        styles.thumb,
                        {
                          borderRadius: radii.sm,
                          backgroundColor: colors.surfaceContainer,
                        },
                      ]}
                    />
                  ) : (
                    <View
                      style={[
                        styles.thumb,
                        styles.thumbPlaceholder,
                        {
                          borderRadius: radii.sm,
                          backgroundColor: colors.surfaceContainer,
                          borderColor: colors.outlineVariant,
                        },
                      ]}
                    >
                      <AppText variant="headlineSm" color="onSurfaceVariant">
                        M
                      </AppText>
                    </View>
                  )}
                  <View style={[styles.flex1, { gap: 2 }]}>
                    <AppText
                      variant="headlineSm"
                      color="onSurface"
                      numberOfLines={1}
                    >
                      {listing.title}
                    </AppText>
                    <AppText
                      variant="bodySm"
                      color="onSurfaceVariant"
                      tabular
                      numberOfLines={1}
                    >
                      {listing.locality}, {listing.city} ·{" "}
                      {formatPrice(listing.priceRupees, {
                        priceHidden: listing.priceHidden,
                      })}
                    </AppText>
                    {listing.agencyName ? (
                      <AppText
                        variant="labelMd"
                        color="onSurfaceVariant"
                        numberOfLines={1}
                      >
                        {listing.agencyName}
                      </AppText>
                    ) : null}
                  </View>
                </Card>
              ) : null}

              <Card
                testID="buyer-inquire-sender-card"
                padding="sm"
                style={[styles.senderRow, { gap: spacing.sm }]}
              >
                <View style={[styles.flex1, { gap: 2 }]}>
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    Sending as
                  </AppText>
                  <AppText
                    variant="bodyMd"
                    color="onSurface"
                    numberOfLines={1}
                  >
                    {senderSummary}
                  </AppText>
                </View>
                <StatusTag
                  testID="buyer-inquire-sender-status"
                  label={auth?.isEmailVerified ? "Verified" : "Unverified"}
                  variant={auth?.isEmailVerified ? "outline" : "neutral"}
                />
              </Card>

              {!auth?.isEmailVerified ? (
                <Card
                  testID="buyer-inquire-unverified-notice"
                  variant="muted"
                  padding="md"
                  style={{ gap: spacing.sm }}
                >
                  <AppText variant="bodySm" color="onSurface">
                    Your email isn&apos;t verified yet. Your inquiry will still
                    be delivered to the agency, marked as unverified and not
                    billable.
                  </AppText>
                  <Pressable
                    testID="buyer-inquire-verify-email"
                    accessibilityRole="button"
                    accessibilityLabel="Verify email"
                    onPress={() => router.push("/(auth)/verify-email")}
                    style={({ pressed }) => [
                      styles.inlineAction,
                      { opacity: pressed ? 0.72 : 1 },
                    ]}
                  >
                    <AppText
                      variant="labelMd"
                      color="onSurface"
                      style={{ textDecorationLine: "underline" }}
                    >
                      Verify email
                    </AppText>
                  </Pressable>
                </Card>
              ) : null}

              <View style={{ gap: spacing.sm }}>
                <AppText variant="labelMd" color="onSurface">
                  Intent (optional)
                </AppText>
                <View style={[styles.chipWrap, { gap: spacing.sm }]}>
                  {INTENT_OPTIONS.map((intent) => (
                    <Chip
                      key={intent}
                      testID={`buyer-inquire-intent-${intent
                        .toLowerCase()
                        .replace(/\s+/g, "-")}`}
                      label={intent}
                      selected={selectedIntents.includes(intent)}
                      disabled={submitMutation.isPending}
                      onPress={() => toggleIntent(intent)}
                    />
                  ))}
                </View>
              </View>

              <InputField
                testID="buyer-inquire-message"
                label="Message"
                required
                multiline
                placeholder="Introduce yourself and share what you would like to know about this residence, or your preferred viewing window."
                value={message}
                onChangeText={(text) => {
                  setMessage(text);
                  if (messageError) setMessageError(undefined);
                  if (formError) setFormError(undefined);
                }}
                error={messageError}
                helperText={`Minimum ${MIN_MESSAGE_LENGTH} characters.`}
                maxLength={1200}
                editable={!submitMutation.isPending}
                inputStyle={styles.messageInput}
              />

              <View style={{ gap: spacing.xs }}>
                <AppText variant="bodySm" color="onSurfaceVariant">
                  Sending another inquiry on the same home within{" "}
                  {LEAD_DUPLICATE_WINDOW_DAYS} days is still delivered, marked
                  as a duplicate.
                </AppText>
                <AppText variant="bodySm" color="onSurfaceVariant">
                  Your message is shared directly with the listing agency.
                  Contact details are not posted publicly.
                </AppText>
              </View>

              {formError ? (
                <ErrorBanner
                  testID="buyer-inquire-error"
                  message={formError}
                  onDismiss={() => setFormError(undefined)}
                />
              ) : null}

              <Button
                testID="buyer-inquire-submit"
                label="Send inquiry"
                variant="primary"
                fullWidth
                loading={submitMutation.isPending}
                onPress={() => {
                  void handleSubmit();
                }}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex1: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  listingSummaryRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  thumb: {
    width: 64,
    height: 64,
  },
  thumbPlaceholder: {
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  senderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  inlineAction: {
    alignSelf: "flex-start",
    minHeight: 48,
    minWidth: 48,
    justifyContent: "center",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  messageInput: {
    minHeight: 112,
  },
  checkBadge: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
});
