import React from "react";
import { View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { colors, radius } from "@/src/theme";

type Props = {
  children: React.ReactNode;
  bg?: string;
  borderColor?: string;
  borderRadius?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

// Neo-brutalist hard shadow: a dark layer offset behind the surface.
export function NeoCard({
  children,
  bg = colors.surface,
  borderColor = colors.border,
  borderRadius = radius.lg,
  offset = 4,
  style,
  testID,
}: Props) {
  return (
    <View style={[styles.wrap, style]} testID={testID}>
      <View
        style={[
          StyleSheet.absoluteFillObject,
          {
            backgroundColor: borderColor,
            borderRadius,
            transform: [{ translateX: offset }, { translateY: offset }],
          },
        ]}
      />
      <View
        style={{
          backgroundColor: bg,
          borderRadius,
          borderWidth: 2,
          borderColor,
        }}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "relative" },
});
