import { Redirect } from "expo-router";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getRoleHomeRoute, useAuthState } from "@/features/auth";
import { useTheme } from "@/shared/theme";
import { Wordmark } from "@/shared/ui";

export default function IndexScreen() {
  const { colors } = useTheme();
  const { data, isLoading, isError } = useAuthState();

  if (isLoading) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        <View style={styles.center}>
          <Wordmark size="hero" />
        </View>
      </SafeAreaView>
    );
  }

  // Signed-out visitors and unconfigured demo launches go straight to Buyer home
  // so browsing published listings works immediately (ADR-015).
  if (isError || !data?.profile) {
    return <Redirect href="/(buyer)" />;
  }

  return <Redirect href={getRoleHomeRoute(data.profile.role)} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
