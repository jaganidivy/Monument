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
  Divider,
  ErrorBanner,
  InputField,
  Wordmark,
} from "@/shared/ui";
import {
  getAuthErrorMessage,
  getRoleHomeRoute,
  useSignIn,
} from "../useAuth";

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function SignInScreen() {
  const router = useRouter();
  const { colors, fonts, spacing } = useTheme();
  const signIn = useSignIn();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();

  async function handleSubmit() {
    setFormError(undefined);
    const trimmedEmail = email.trim();
    let hasError = false;

    if (!trimmedEmail) {
      setEmailError("Enter your email address.");
      hasError = true;
    } else if (!isValidEmail(trimmedEmail)) {
      setEmailError("Enter a valid email address.");
      hasError = true;
    } else {
      setEmailError(undefined);
    }

    if (!password) {
      setPasswordError("Enter your password.");
      hasError = true;
    } else {
      setPasswordError(undefined);
    }

    if (hasError) {
      return;
    }

    try {
      const nextState = await signIn.mutateAsync({
        email: trimmedEmail,
        password,
      });
      router.replace(getRoleHomeRoute(nextState.profile?.role ?? null));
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
              paddingTop: spacing.xl,
              paddingBottom: spacing.xl,
              gap: spacing.xl,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.header, { gap: spacing.lg }]}>
            <View style={styles.wordmarkRow}>
              <Wordmark size="compact" />
            </View>

            <View style={{ gap: spacing.xs }}>
              <AppText
                variant="displayLgMobile"
                color="onBackground"
                accessibilityRole="header"
              >
                {"A private collection of Indian "}
                <AppText
                  variant="displayLgMobile"
                  color="onBackground"
                  italic
                  style={{ fontFamily: fonts.displayItalic }}
                >
                  residences
                </AppText>
              </AppText>
              <AppText variant="bodyMd" color="onSurfaceVariant">
                Curated homes from ₹5 Cr across Mumbai, Delhi NCR, Bengaluru,
                and Goa.
              </AppText>
            </View>
          </View>

          <View style={[styles.form, { gap: spacing.lg }]}>
            <InputField
              testID="sign-in-email"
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
              editable={!signIn.isPending}
            />

            <InputField
              testID="sign-in-password"
              label="Password"
              placeholder="Enter your password"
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
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={() => {
                void handleSubmit();
              }}
              editable={!signIn.isPending}
              trailingAdornment={
                <Pressable
                  testID="sign-in-toggle-password"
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

            {formError ? (
              <ErrorBanner
                testID="sign-in-error"
                message={formError}
                onDismiss={() => setFormError(undefined)}
              />
            ) : null}

            <Button
              testID="sign-in-submit"
              label="Sign in"
              onPress={() => {
                void handleSubmit();
              }}
              loading={signIn.isPending}
              fullWidth
            />

            <View style={{ gap: spacing.md, paddingTop: spacing.xs }}>
              <Button
                testID="sign-in-browse"
                label="Browse listings"
                variant="secondary"
                onPress={() => router.replace("/(buyer)")}
                disabled={signIn.isPending}
                fullWidth
              />

              <View style={styles.linkRow}>
                <AppText variant="bodySm" color="onSurfaceVariant">
                  New to Monument?
                </AppText>
                <Pressable
                  testID="sign-in-create-account"
                  accessibilityRole="button"
                  accessibilityLabel="Create an account"
                  onPress={() => router.push("/(auth)/sign-up")}
                  style={styles.inlineLink}
                >
                  <AppText
                    variant="labelLg"
                    color="onSurface"
                    style={{ textDecorationLine: "underline" }}
                  >
                    Create an account
                  </AppText>
                </Pressable>
              </View>
            </View>
          </View>

          <View style={[styles.footer, { gap: spacing.md }]}>
            <Divider />
            <AppText
              testID="sign-in-demo-note"
              variant="labelMd"
              color="onSurfaceVariant"
              align="center"
            >
              Sample listings and fictional agencies for demonstration only.
            </AppText>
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
  header: {
    width: "100%",
  },
  wordmarkRow: {
    alignItems: "flex-start",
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
  linkRow: {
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
  footer: {
    width: "100%",
  },
});
