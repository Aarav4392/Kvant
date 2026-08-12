import React, { useState } from "react";
import { View, ViewStyle, StyleProp, ScrollView, ScrollViewProps } from "react-native";
import { SafeAreaView, Edge } from "react-native-safe-area-context";

import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, layout } from "@/src/theme";

type ScreenProps = {
  children: React.ReactNode;
  edges?: readonly Edge[];
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** Page root: fills the window, paints the app background, respects notches. */
export function Screen({ children, edges = ["top"], style, testID }: ScreenProps) {
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: colors.bg }, style]} edges={edges} testID={testID}>
      {children}
    </SafeAreaView>
  );
}

type BoundedProps = {
  children: React.ReactNode;
  /** Max width of the content column. Defaults to the wide/dashboard width. */
  maxWidth?: number;
  /** Override the responsive horizontal padding (pass 0 for flush edges). */
  gutter?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Centers a content column and caps its width so screens stay readable on
 * desktop instead of stretching across the whole window.
 */
export function Bounded({ children, maxWidth = layout.wide, gutter, style, testID }: BoundedProps) {
  const { gutter: defaultGutter } = useResponsive();
  return (
    <View
      testID={testID}
      style={[
        { width: "100%", maxWidth, alignSelf: "center", paddingHorizontal: gutter ?? defaultGutter },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * contentContainerStyle for a ScrollView/FlatList that should behave like
 * <Bounded>: responsive side padding, centered, width-capped.
 */
export function useContentStyle(
  maxWidth: number = layout.wide,
  opts?: { top?: number; bottom?: number; gutter?: number },
): ViewStyle {
  const { gutter } = useResponsive();
  return {
    width: "100%",
    maxWidth,
    alignSelf: "center",
    paddingHorizontal: opts?.gutter ?? gutter,
    paddingTop: opts?.top ?? 8,
    paddingBottom: opts?.bottom ?? 40,
  };
}

/** A ScrollView whose content is already bounded and centered. */
export function BoundedScroll({
  children,
  maxWidth = layout.wide,
  top,
  bottom,
  contentContainerStyle,
  ...rest
}: ScrollViewProps & {
  children: React.ReactNode;
  maxWidth?: number;
  top?: number;
  bottom?: number;
}) {
  const content = useContentStyle(maxWidth, { top, bottom });
  return (
    <ScrollView contentContainerStyle={[content, contentContainerStyle]} {...rest}>
      {children}
    </ScrollView>
  );
}

type AutoGridProps = {
  children: React.ReactNode;
  /** Minimum cell width; the column count is the most that still fits it. */
  min: number;
  gap?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Wrapping grid: 1 column on phones, more as the window gets wider.
 *
 * Columns are computed from the measured width rather than left to flexGrow,
 * because a grow-based grid stretches a short final row — one leftover card
 * would span the full width instead of keeping its column.
 */
export function AutoGrid({ children, min, gap = 12, style }: AutoGridProps) {
  const [width, setWidth] = useState(0);
  const items = React.Children.toArray(children).filter(Boolean);

  // Never more columns than there are items, so a 3-item grid spreads across
  // the row instead of leaving a gap where a 4th column would go.
  const fitting = width > 0 ? Math.max(1, Math.floor((width + gap) / (min + gap))) : 1;
  const columns = Math.max(1, Math.min(fitting, items.length));
  const itemWidth = width > 0 ? (width - gap * (columns - 1)) / columns : undefined;

  return (
    <View
      style={[{ flexDirection: "row", flexWrap: "wrap", gap }, style]}
      onLayout={(e) => {
        const next = e.nativeEvent.layout.width;
        // Ignore sub-pixel jitter so this doesn't loop on resize.
        if (Math.abs(next - width) > 0.5) setWidth(next);
      }}
    >
      {items.map((child, i) => (
        <View key={i} style={itemWidth === undefined ? { width: "100%" } : { width: itemWidth }}>
          {child}
        </View>
      ))}
    </View>
  );
}
