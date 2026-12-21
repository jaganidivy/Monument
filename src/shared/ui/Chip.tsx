import React, { type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  tabular?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Chip({
  label,
  selected = false,
  onPress,
  disabled = false,
  leadingIcon,
  trailingIcon,
  tabular = false,
  accessibilityLabel,
  testID,
  style,
}: ChipProps) {
  const { colors, radii, spacing } = useTheme();

  const visualPill = (
    <View
      style={[
        styles.pill,
        {
          borderRadius: radii.full,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
          gap: spacing.xs,
          backgroundColor: selected ? colors.primary : colors.surfaceContainerLow,
          borderColor: selected ? colors.primary : colors.outlineVariant,
        },
      ]}
    >
      {leadingIcon ? <View style={styles.iconSlot}>{leadingIcon}</View> : null}
      <AppText
        variant="labelMd"
        color={selected ? 'onPrimary' : 'onSurface'}
        tabular={tabular}
        numberOfLines={1}
      >
        {label}
      </AppText>
      {trailingIcon ? <View style={styles.iconSlot}>{trailingIcon}</View> : null}
    </View>
  );

  if (!onPress) {
    return (
      <View testID={testID} style={[styles.touchTarget, style]}>
        {visualPill}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.touchTarget,
        { opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {visualPill}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchTarget: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
  },
  pill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
