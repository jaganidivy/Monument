import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/shared/theme';

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  subtle?: boolean;
  spacing?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Divider({
  orientation = 'horizontal',
  subtle = true,
  spacing = 0,
  style,
  testID,
}: DividerProps) {
  const { colors } = useTheme();
  const color = subtle ? colors.outlineVariant : colors.warmTaupe;

  const orientationStyle: ViewStyle =
    orientation === 'horizontal'
      ? {
          height: 1,
          width: '100%',
          marginVertical: spacing,
          backgroundColor: color,
        }
      : {
          width: 1,
          alignSelf: 'stretch',
          marginHorizontal: spacing,
          backgroundColor: color,
        };

  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[styles.base, orientationStyle, style]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    flexShrink: 0,
  },
});
