import React, { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/shared/theme';

export type CardVariant = 'default' | 'muted' | 'flat';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  padding?: CardPadding;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Card({
  children,
  variant = 'default',
  padding = 'md',
  onPress,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: CardProps) {
  const { colors, radii, spacing } = useTheme();

  const resolvedPadding = (() => {
    switch (padding) {
      case 'none':
        return 0;
      case 'sm':
        return spacing.md;
      case 'lg':
        return spacing.pageMargin;
      case 'md':
      default:
        return spacing.lg;
    }
  })();

  const surfaceStyle: ViewStyle = {
    borderRadius: radii.md,
    padding: resolvedPadding,
    backgroundColor:
      variant === 'muted' ? colors.surfaceContainer : colors.surfaceContainerLow,
    borderWidth: variant === 'flat' ? 0 : 1,
    borderColor: variant === 'flat' ? 'transparent' : colors.outlineVariant,
  };

  if (onPress) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [
          styles.base,
          surfaceStyle,
          styles.interactive,
          { opacity: disabled ? 0.5 : pressed ? 0.88 : 1 },
          style,
        ]}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View testID={testID} style={[styles.base, surfaceStyle, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
  interactive: {
    minHeight: 48,
    minWidth: 48,
  },
});
