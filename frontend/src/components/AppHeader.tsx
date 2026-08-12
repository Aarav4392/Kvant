import React from "react";
import { View, Text, StyleSheet } from "react-native";

import { IconButton } from "@/src/components/IconButton";
import { Bounded } from "@/src/components/Layout";
import { useResponsive } from "@/src/hooks/use-responsive";
import { colors, layout } from "@/src/theme";

type Props = {
  title?: string;
  onBack?: () => void;
  /** Trailing controls (buttons, badges). */
  right?: React.ReactNode;
  maxWidth?: number;
  /** Hairline under the header — use on screens with scrolling content. */
  divider?: boolean;
  backTestID?: string;
};

/**
 * Shared screen header. Title is centered on phones (thumb-reachable back
 * button on the left) and left-aligned on desktop where centering a title in a
 * 1100px column just looks lost.
 */
export function AppHeader({ title, onBack, right, maxWidth = layout.wide, divider, backTestID }: Props) {
  const { isWide, select } = useResponsive();
  const titleSize = select({ xs: 20, md: 24, lg: 28 });

  return (
    <View style={[styles.wrap, divider && styles.divider]}>
      <Bounded maxWidth={maxWidth} style={[styles.row, { paddingVertical: select({ xs: 8, md: 14 }) }]}>
        {/* The spacer only exists to balance a centered title, so drop it on
            desktop when there is no back button to balance against. */}
        <View style={[styles.left, !onBack && isWide && { minWidth: 0 }]}>
          {onBack ? (
            <IconButton
              name="chevron-back"
              size={26}
              onPress={onBack}
              label="Go back"
              testID={backTestID}
              style={{ marginLeft: -10 }}
            />
          ) : null}
        </View>

        {title ? (
          <Text
            style={[
              styles.title,
              { fontSize: titleSize },
              isWide ? styles.titleWide : styles.titleCentered,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        <View style={styles.right}>{right}</View>
      </Bounded>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  divider: { borderBottomWidth: 2, borderBottomColor: colors.border },
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  title: {
    fontWeight: "900",
    color: colors.textPrimary,
    letterSpacing: -0.5,
    flex: 1,
  },
  titleCentered: { textAlign: "center" },
  titleWide: { textAlign: "left", marginLeft: 4 },
  // Equal-width side slots keep a centered title actually centered.
  left: { minWidth: 44, alignItems: "flex-start" },
  right: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 44, justifyContent: "flex-end" },
});
