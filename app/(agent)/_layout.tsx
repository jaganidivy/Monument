import { Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/shared/theme";

function ActiveTabBar({ focused }: { focused: boolean }) {
  const { colors, radii } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.indicator,
        {
          backgroundColor: focused ? colors.primary : "transparent",
          borderRadius: radii.full,
        },
      ]}
    />
  );
}

export default function AgentLayout() {
  const { colors, fonts, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, spacing.sm);

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarActiveTintColor: colors.onSurface,
        tabBarInactiveTintColor: colors.onSurfaceVariant,
        tabBarStyle: {
          backgroundColor: colors.surfaceContainerLow,
          borderTopColor: colors.outlineVariant,
          borderTopWidth: 1,
          elevation: 0,
          height: 56 + bottomPadding,
          paddingTop: spacing.xs,
          paddingBottom: bottomPadding,
        },
        tabBarItemStyle: {
          minHeight: 48,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.bodyMedium,
          fontSize: 12,
          lineHeight: 16,
          letterSpacing: 0.2,
          marginBottom: 2,
        },
        tabBarIcon: ({ focused }) => <ActiveTabBar focused={focused} />,
        tabBarIconStyle: {
          height: 6,
          width: 24,
          marginBottom: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Listings",
          tabBarAccessibilityLabel: "Listings",
          tabBarButtonTestID: "agent-tab-listings",
        }}
      />
      <Tabs.Screen
        name="leads/index"
        options={{
          title: "Leads",
          tabBarAccessibilityLabel: "Leads",
          tabBarButtonTestID: "agent-tab-leads",
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: "Wallet",
          tabBarAccessibilityLabel: "Wallet",
          tabBarButtonTestID: "agent-tab-wallet",
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarAccessibilityLabel: "Account",
          tabBarButtonTestID: "agent-tab-account",
        }}
      />
      <Tabs.Screen
        name="listings/edit"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="leads/[id]"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  indicator: {
    width: 24,
    height: 2,
  },
});
