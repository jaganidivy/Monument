import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/shared/theme';

import { AppText } from './AppText';

export type WordmarkSize = 'compact' | 'default' | 'hero';
export type WordmarkTone = 'default' | 'inverse';

export interface WordmarkProps {
  size?: WordmarkSize;
  tone?: WordmarkTone;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const SIZE_CONFIG: Record<
  WordmarkSize,
  {
    brandSize: number;
    brandLineHeight: number;
    brandTracking: number;
    ruleWidth: number;
    ruleGap: number;
    subSize: number;
    subLineHeight: number;
    subTracking: number;
  }
> = {
  compact: {
    brandSize: 16,
    brandLineHeight: 20,
    brandTracking: 3.2,
    ruleWidth: 44,
    ruleGap: 4,
    subSize: 10,
    subLineHeight: 12,
    subTracking: 3.6,
  },
  default: {
    brandSize: 22,
    brandLineHeight: 26,
    brandTracking: 4.4,
    ruleWidth: 64,
    ruleGap: 6,
    subSize: 11,
    subLineHeight: 14,
    subTracking: 4.8,
  },
  hero: {
    brandSize: 30,
    brandLineHeight: 36,
    brandTracking: 6,
    ruleWidth: 88,
    ruleGap: 8,
    subSize: 12,
    subLineHeight: 16,
    subTracking: 6,
  },
};

export function Wordmark({
  size = 'default',
  tone = 'default',
  style,
  testID = 'monument-wordmark',
}: WordmarkProps) {
  const { colors, fonts } = useTheme();
  const config = SIZE_CONFIG[size];
  const inkKey = tone === 'inverse' ? 'inverseOnSurface' : 'onSurface';
  const ruleColor = tone === 'inverse' ? colors.inverseOnSurface : colors.warmTaupe;

  return (
    <View
      testID={testID}
      accessibilityRole="header"
      accessibilityLabel="Monument Estates"
      style={[styles.container, style]}
    >
      <AppText
        variant="headlineMd"
        color={inkKey}
        style={{
          fontFamily: fonts.display,
          fontSize: config.brandSize,
          lineHeight: config.brandLineHeight,
          letterSpacing: config.brandTracking,
        }}
      >
        MONUMENT
      </AppText>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={{
          width: config.ruleWidth,
          height: 1,
          backgroundColor: ruleColor,
          marginVertical: config.ruleGap,
        }}
      />
      <AppText
        variant="labelSm"
        color={inkKey}
        style={{
          fontFamily: fonts.body,
          fontSize: config.subSize,
          lineHeight: config.subLineHeight,
          letterSpacing: config.subTracking,
        }}
      >
        ESTATES
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
