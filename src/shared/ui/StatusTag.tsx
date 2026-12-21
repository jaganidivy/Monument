import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';

export type StatusTagVariant = 'neutral' | 'strong' | 'outline' | 'muted';

export interface StatusTagProps {
  label: string;
  variant?: StatusTagVariant;
  uppercase?: boolean;
  tabular?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Monochrome status tag using charcoal, taupe, and ivory neutrals only.
 * Never renders colored or pulsing status dots.
 */
export function StatusTag({
  label,
  variant = 'neutral',
  uppercase = false,
  tabular = false,
  accessibilityLabel,
  testID,
  style,
}: StatusTagProps) {
  const { colors, radii, spacing } = useTheme();

  const palette = (() => {
    switch (variant) {
      case 'strong':
        return {
          backgroundColor: colors.primary,
          borderColor: colors.primary,
          textColor: 'onPrimary' as const,
        };
      case 'outline':
        return {
          backgroundColor: colors.surfaceContainerLow,
          borderColor: colors.outline,
          textColor: 'onSurface' as const,
        };
      case 'muted':
        return {
          backgroundColor: colors.secondaryContainer,
          borderColor: colors.outlineVariant,
          textColor: 'onSecondaryContainer' as const,
        };
      case 'neutral':
      default:
        return {
          backgroundColor: colors.surfaceContainer,
          borderColor: colors.outlineVariant,
          textColor: 'onSurfaceVariant' as const,
        };
    }
  })();

  return (
    <View
      testID={testID}
      accessibilityRole="text"
      accessibilityLabel={accessibilityLabel ?? label}
      style={[
        styles.tag,
        {
          borderRadius: radii.full,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.xs,
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
        },
        style,
      ]}
    >
      <AppText
        variant="labelMd"
        color={palette.textColor}
        uppercase={uppercase}
        tabular={tabular}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
