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
import type { AgentStatus, UserRole } from "@/data/auth";
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  CompactRowSkeleton,
  Divider,
  ErrorBanner,
  InputField,
  StatusTag,
} from "@/shared/ui";
import {
  getAuthErrorMessage,
  useAuthState,
  useSignOut,
  useUpdateDisplayName,
} from "../useAuth";

export interface AccountScreenProps {
  role: UserRole;
}

const ROLE_LABELS: Record<UserRole, string> = {
  buyer: "Buyer",
  agent: "Agent",
  owner: "Private owner",
  admin: "Admin",
};

const AGENT_STATUS_LABELS: Record<AgentStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

const DEMO_DISCLOSURES: Record<UserRole, string> = {
  buyer:
    "This is a demonstration app using fictional listings and sample data. No real payments, agencies, or listings are active.",
  agent:
    "Demonstration account using fictional agency data and a sample RERA label. No real billing gateways or bank accounts are connected.",
  owner:
    "Demonstration app using fictional data. No real agencies or listings are active.",
  admin:
    "Demonstration admin account. Fictional listings, sample leads, and simulated credits only. Schema and security rules are enforced in Postgres.",
};

export function AccountScreen({ role }: AccountScreenProps) {
  const router = useRouter();
  const { colors, spacing } = useTheme();

  const authQuery = useAuthState();
  const signOutMutation = useSignOut();
  const updateName = useUpdateDisplayName();

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [nameError, setNameError] = useState<string | undefined>();
  const [bannerError, setBannerError] = useState<string | undefined>();

  const session = authQuery.data;
  const isSignedIn = Boolean(session?.userId);
  const displayRole = session?.profile?.role ?? role;
  const displayName =
    session?.profile?.displayName ?? session?.email ?? "Monument member";
  const agentApp = session?.agentApplication ?? null;

  function beginEditName() {
    setDraftName(session?.profile?.displayName ?? "");
    setNameError(undefined);
    setBannerError(undefined);
    setEditingName(true);
  }

  async function saveDisplayName() {
    const trimmed = draftName.trim();
    if (trimmed.length < 2) {
      setNameError("Enter at least 2 characters.");
      return;
    }
    setNameError(undefined);
    setBannerError(undefined);
    try {
      await updateName.mutateAsync(trimmed);
      setEditingName(false);
    } catch (err) {
      setBannerError(getAuthErrorMessage(err));
    }
  }

  async function handleSignOut() {
    setBannerError(undefined);
    try {
      await signOutMutation.mutateAsync();
      router.replace("/(auth)/sign-in");
    } catch (err) {
      setBannerError(getAuthErrorMessage(err));
    }
  }

  function renderAreaNoteCard() {
    return (
      <Card padding="md" style={styles.rowBetween}>
        <View style={{ gap: 2, flex: 1 }}>
          <AppText variant="titleMd" color="onSurface">
            Area unit
          </AppText>
          <AppText variant="bodySm" color="onSurfaceVariant">
            Shown in sq ft across listings (1 sq yd = 9 sq ft)
          </AppText>
        </View>
        <StatusTag label="sq ft" variant="neutral" />
      </Card>
    );
  }

  return (
    <SafeAreaView
      edges={["top"]}
      style={[styles.safe, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "android" ? "height" : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingHorizontal: spacing.pageMargin,
              paddingTop: spacing.xl,
              paddingBottom: spacing.xl,
              gap: spacing.lg,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <AppText
            variant="displayLgMobile"
            color="onBackground"
            accessibilityRole="header"
          >
            Account
          </AppText>

          {authQuery.isError ? (
            <ErrorBanner
              testID={`${role}-account-load-error`}
              message={getAuthErrorMessage(authQuery.error)}
              dismissLabel="Retry"
              onDismiss={() => {
                void authQuery.refetch();
              }}
            />
          ) : null}

          {bannerError ? (
            <ErrorBanner
              testID={`${role}-account-error`}
              message={bannerError}
              onDismiss={() => setBannerError(undefined)}
            />
          ) : null}

          {authQuery.isLoading ? (
            <View style={{ gap: spacing.md }}>
              <CompactRowSkeleton />
              <CompactRowSkeleton />
            </View>
          ) : !isSignedIn ? (
            <View style={{ gap: spacing.lg }}>
              <Card testID={`${role}-account-signed-out`} padding="lg" style={{ gap: spacing.md }}>
                <AppText variant="headlineMd" color="onSurface">
                  Sign in to your account
                </AppText>
                <AppText variant="bodyMd" color="onSurfaceVariant">
                  Sign in to send inquiries to verified agencies and keep a
                  record of your submitted requests.
                </AppText>
                <View style={{ gap: spacing.sm, paddingTop: spacing.xs }}>
                  <Button
                    testID={`${role}-account-sign-in`}
                    label="Sign in"
                    onPress={() => router.push("/(auth)/sign-in")}
                    fullWidth
                  />
                  <Button
                    testID={`${role}-account-create-account`}
                    label="Create account"
                    variant="secondary"
                    onPress={() => router.push("/(auth)/sign-up")}
                    fullWidth
                  />
                </View>
              </Card>

              {renderAreaNoteCard()}

              <Card variant="muted" padding="md">
                <AppText variant="bodySm" color="onSurfaceVariant">
                  {DEMO_DISCLOSURES[role]}
                </AppText>
              </Card>
            </View>
          ) : (
            <View style={{ gap: spacing.lg }}>
              <Card testID={`${role}-account-profile-card`} padding="md" style={{ gap: spacing.md }}>
                {editingName ? (
                  <View style={{ gap: spacing.md }}>
                    <InputField
                      testID={`${role}-account-name-input`}
                      label="Display name"
                      value={draftName}
                      onChangeText={(text) => {
                        setDraftName(text);
                        if (nameError) setNameError(undefined);
                      }}
                      error={nameError}
                      autoCapitalize="words"
                      editable={!updateName.isPending}
                    />
                    <View style={[styles.inlineActions, { gap: spacing.sm }]}>
                      <View style={styles.flex}>
                        <Button
                          testID={`${role}-account-name-cancel`}
                          label="Cancel"
                          variant="secondary"
                          size="sm"
                          onPress={() => setEditingName(false)}
                          disabled={updateName.isPending}
                          fullWidth
                        />
                      </View>
                      <View style={styles.flex}>
                        <Button
                          testID={`${role}-account-name-save`}
                          label="Save name"
                          size="sm"
                          onPress={() => {
                            void saveDisplayName();
                          }}
                          loading={updateName.isPending}
                          fullWidth
                        />
                      </View>
                    </View>
                  </View>
                ) : (
                  <View style={styles.rowBetweenTop}>
                    <View style={{ gap: 2, flex: 1 }}>
                      <AppText
                        variant="headlineSm"
                        color="onSurface"
                        numberOfLines={1}
                      >
                        {displayName}
                      </AppText>
                      {displayRole === "agent" && agentApp ? (
                        <AppText variant="bodyMd" color="onSurfaceVariant">
                          {agentApp.agencyName}
                        </AppText>
                      ) : null}
                      {displayRole === "agent" && agentApp ? (
                        <AppText variant="bodySm" color="onSurfaceVariant">
                          {agentApp.reraNumber
                            ? `${agentApp.city} · Demo RERA: ${agentApp.reraNumber}`
                            : agentApp.city}
                        </AppText>
                      ) : null}
                      {session?.email ? (
                        <AppText
                          variant="bodySm"
                          color="onSurfaceVariant"
                          numberOfLines={1}
                        >
                          {session.email}
                        </AppText>
                      ) : null}
                    </View>
                    <StatusTag
                      testID={`${role}-account-role-tag`}
                      label={ROLE_LABELS[displayRole]}
                      variant="neutral"
                    />
                  </View>
                )}

                {!editingName ? (
                  <>
                    <Divider />
                    <View style={styles.rowBetween}>
                      <Pressable
                        testID={`${role}-account-edit-name`}
                        accessibilityRole="button"
                        accessibilityLabel="Edit display name"
                        onPress={beginEditName}
                        style={styles.textAction}
                      >
                        <AppText variant="labelMd" color="onSurface">
                          Edit display name
                        </AppText>
                      </Pressable>

                      {displayRole === "agent" && agentApp ? (
                        <StatusTag
                          testID="agent-account-status-tag"
                          label={AGENT_STATUS_LABELS[agentApp.status]}
                          variant={
                            agentApp.status === "approved" ? "strong" : "outline"
                          }
                        />
                      ) : null}
                    </View>
                  </>
                ) : null}
              </Card>

              {displayRole !== "admin" ? (
                <Card padding="md" style={styles.rowBetween}>
                  <View style={{ gap: 2, flex: 1 }}>
                    <AppText variant="titleMd" color="onSurface">
                      Email verification
                    </AppText>
                    <AppText variant="bodySm" color="onSurfaceVariant">
                      {session?.isEmailVerified ? "Verified" : "Unverified"}
                    </AppText>
                  </View>
                  {session?.isEmailVerified ? (
                    <StatusTag label="Verified" variant="strong" />
                  ) : (
                    <Button
                      testID={`${role}-account-verify-email`}
                      label="Verify email"
                      variant="secondary"
                      size="sm"
                      onPress={() =>
                        router.push({
                          pathname: "/(auth)/verify-email",
                          params: session?.email
                            ? { email: session.email }
                            : undefined,
                        })
                      }
                    />
                  )}
                </Card>
              ) : null}

              {renderAreaNoteCard()}

              {displayRole === "buyer" ? (
                <Card padding="none">
                  <Pressable
                    testID="buyer-account-my-inquiries"
                    accessibilityRole="button"
                    accessibilityLabel="My inquiries"
                    onPress={() => router.push("/(buyer)/inquiries")}
                    style={[
                      styles.listRow,
                      { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
                    ]}
                  >
                    <AppText variant="bodyMd" color="onSurface">
                      My inquiries
                    </AppText>
                    <AppText variant="titleMd" color="onSurfaceVariant">
                      {"\u203A"}
                    </AppText>
                  </Pressable>
                  <Divider />
                  <Pressable
                    testID="buyer-account-agent-application"
                    accessibilityRole="button"
                    accessibilityLabel={
                      agentApp ? "Agent application status" : "Apply as an agent"
                    }
                    onPress={() => router.push("/(auth)/agent-application")}
                    style={[
                      styles.listRow,
                      { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
                    ]}
                  >
                    <View style={{ gap: 2, flex: 1 }}>
                      <AppText variant="bodyMd" color="onSurface">
                        {agentApp
                          ? "Agent application status"
                          : "Apply as an agent"}
                      </AppText>
                      <AppText variant="bodySm" color="onSurfaceVariant">
                        {agentApp
                          ? `${agentApp.agencyName} · ${AGENT_STATUS_LABELS[agentApp.status]}`
                          : "Request a verified professional account"}
                      </AppText>
                    </View>
                    <AppText variant="titleMd" color="onSurfaceVariant">
                      {"\u203A"}
                    </AppText>
                  </Pressable>
                </Card>
              ) : null}

              {displayRole === "owner" ? (
                <Card padding="md">
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    As a private owner, your property requests are routed to
                    verified agencies as Vendor Leads. To browse homes as a
                    buyer or apply as an agent, use a separate account.
                  </AppText>
                </Card>
              ) : null}

              <Card variant="muted" padding="md">
                <AppText variant="bodySm" color="onSurfaceVariant">
                  {DEMO_DISCLOSURES[displayRole]}
                </AppText>
              </Card>

              <Button
                testID={`${role}-account-sign-out`}
                label="Sign out"
                variant="secondary"
                onPress={() => {
                  void handleSignOut();
                }}
                loading={signOutMutation.isPending}
                fullWidth
              />
            </View>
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
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowBetweenTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  inlineActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  textAction: {
    minHeight: 48,
    justifyContent: "center",
  },
  listRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
});
