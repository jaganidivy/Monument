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
import { useTheme } from "@/shared/theme";
import {
  AppText,
  Button,
  Card,
  Divider,
  ErrorBanner,
  InputField,
} from "@/shared/ui";
import {
  getAuthErrorMessage,
  getRoleHomeRoute,
  useSignUp,
} from "../useAuth";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function SignUpScreen() {
  const router = useRouter();
  const { colors, radii, spacing } = useTheme();
  const signUp = useSignUp();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [applyAsAgentNext, setApplyAsAgentNext] = useState(false);

  const [nameError, setNameError] = useState<string | undefined>();
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();

  async function handleSubmit() {
    setFormError(undefined);
    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();
    let hasError = false;

    if (trimmedName.length < 2) {
      setNameError("Enter your full name.");
      hasError = true;
    } else {
      setNameError(undefined);
    }

    if (!trimmedEmail) {
      setEmailError("Enter your email address.");
      hasError = true;
    } else if (!isValidEmail(trimmedEmail)) {
      setEmailError("Enter a valid email address.");
      hasError = true;
    } else {
      setEmailError(undefined);
    }

    if (password.length < 8 || !/\d/.test(password)) {
      setPasswordError("Use at least 8 characters including a number.");
      hasError = true;
    } else {
      setPasswordError(undefined);
    }

    if (hasError) {
      return;
    }

    try {
      const result = await signUp.mutateAsync({
        displayName: trimmedName,
        email: trimmedEmail,
        password,
      });

      if (result.needsEmailVerification) {
        router.replace({
          pathname: "/(auth)/verify-email",
          params: {
            email: trimmedEmail,
            ...(applyAsAgentNext ? { next: "agent-application" } : null),
          },
        });
        return;
      }

      if (applyAsAgentNext) {
        router.replace("/(auth)/agent-application");
        return;
      }

      router.replace(getRoleHomeRoute(result.state.profile?.role ?? "buyer"));
    } catch (err) {
      setFormError(getAuthErrorMessage(err));
    }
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
                testID="sign-up-back"
                accessibilityRole="button"
                accessibilityLabel="Back to sign in"
                onPress={() => router.back()}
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
                Create account
              </AppText>
            </View>
            <Divider />
          </View>

          <View style={[styles.form, { gap: spacing.lg }]}>
            <InputField
              testID="sign-up-name"
              label="Full name"
              placeholder="Enter your full name"
              value={displayName}
              onChangeText={(text) => {
                setDisplayName(text);
                if (nameError) setNameError(undefined);
                if (formError) setFormError(undefined);
              }}
              error={nameError}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              editable={!signUp.isPending}
            />

            <InputField
              testID="sign-up-email"
              label="Email address"
              placeholder="you@domain.in"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (emailError) setEmailError(undefined);
                if (formError) setFormError(undefined);
              }}
              error={emailError}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              editable={!signUp.isPending}
            />

            <InputField
              testID="sign-up-password"
              label="Password"
              placeholder="Create a password"
              helperText="Use at least 8 characters including a number."
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (passwordError) setPasswordError(undefined);
                if (formError) setFormError(undefined);
              }}
              error={passwordError}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={() => {
                void handleSubmit();
              }}
              editable={!signUp.isPending}
              trailingAdornment={
                <Pressable
                  testID="sign-up-toggle-password"
                  accessibilityRole="button"
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                  onPress={() => setShowPassword((prev) => !prev)}
                  style={styles.toggleButton}
                >
                  <AppText variant="labelMd" color="onSurfaceVariant">
                    {showPassword ? "Hide" : "Show"}
                  </AppText>
                </Pressable>
              }
            />

            <Card variant="muted" padding="md" style={{ gap: spacing.sm }}>
              <AppText variant="labelMd" color="onSurface">
                Account role
              </AppText>
              <AppText variant="bodySm" color="onSurfaceVariant">
                All new accounts start as Buyer so you can browse, save homes,
                and send inquiries. Roles are enforced by the platform.
              </AppText>

              <Pressable
                testID="sign-up-agent-next-toggle"
                accessibilityRole="checkbox"
                accessibilityState={{ checked: applyAsAgentNext }}
                accessibilityLabel="Apply as an agent after creating my account"
                onPress={() => setApplyAsAgentNext((prev) => !prev)}
                style={[
                  styles.optionRow,
                  {
                    backgroundColor: applyAsAgentNext
                      ? colors.surfaceContainerLow
                      : "transparent",
                    borderColor: applyAsAgentNext
                      ? colors.primary
                      : colors.outlineVariant,
                    borderRadius: radii.default,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    marginTop: spacing.xs,
                  },
                ]}
              >
                <View
                  style={[
                    styles.checkboxBox,
                    {
                      borderColor: applyAsAgentNext
                        ? colors.primary
                        : colors.outline,
                      backgroundColor: applyAsAgentNext
                        ? colors.primary
                        : "transparent",
                      borderRadius: radii.sm / 2,
                    },
                  ]}
                >
                  {applyAsAgentNext ? (
                    <AppText variant="labelMd" color="onPrimary">
                      {"\u2713"}
                    </AppText>
                  ) : null}
                </View>
                <View style={styles.flex}>
                  <AppText variant="labelLg" color="onSurface">
                    Apply as an agent after sign-up
                  </AppText>
                  <AppText variant="bodySm" color="onSurfaceVariant">
                    Opens the agency application form for administrator review.
                  </AppText>
                </View>
              </Pressable>
            </Card>

            {formError ? (
              <ErrorBanner
                testID="sign-up-error"
                message={formError}
                onDismiss={() => setFormError(undefined)}
              />
            ) : null}

            <Button
              testID="sign-up-submit"
              label="Create account"
              onPress={() => {
                void handleSubmit();
              }}
              loading={signUp.isPending}
              fullWidth
            />
          </View>

          <View style={styles.footerRow}>
            <AppText variant="bodySm" color="onSurfaceVariant">
              Already have an account?
            </AppText>
            <Pressable
              testID="sign-up-sign-in-link"
              accessibilityRole="button"
              accessibilityLabel="Sign in"
              onPress={() => router.replace("/(auth)/sign-in")}
              style={styles.inlineLink}
            >
              <AppText
                variant="labelLg"
                color="onSurface"
                style={{ textDecorationLine: "underline" }}
              >
                Sign in
              </AppText>
            </Pressable>
          </View>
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
  form: {
    width: "100%",
  },
  toggleButton: {
    minHeight: 48,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  optionRow: {
    minHeight: 48,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  inlineLink: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
});
