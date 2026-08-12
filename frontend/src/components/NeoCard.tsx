import React from "react";
import { View, Pressable, StyleSheet, ViewStyle, StyleProp, Platform } from "react-native";
import { colors, radius, web } from "@/src/theme";

type Props = {
  children: React.ReactNode;
  bg?: string;
  borderColor?: string;
  borderRadius?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
  /** Style for the coloured surface itself (e.g. flex:1 for filling cards). */
  surfaceStyle?: StyleProp<ViewStyle>;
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
  surfaceStyle,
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
        style={[
          {
            backgroundColor: bg,
            borderRadius,
            borderWidth: 2,
            borderColor,
          },
          surfaceStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

type TouchableProps = Props & {
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  /** Style applied to the card inside the pressable (e.g. flex:1). */
  cardStyle?: StyleProp<ViewStyle>;
};

/**
 * Tappable NeoCard. On web the card lifts toward its shadow on hover and
 * presses into it on click — a pointer needs that affordance, a finger doesn't.
 */
export function NeoTouchable({
  children,
  onPress,
  onLongPress,
  disabled,
  accessibilityLabel,
  style,
  cardStyle,
  offset = 4,
  ...cardProps
}: TouchableProps) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed, ...state }) => {
        const hovered = Platform.OS === "web" && (state as { hovered?: boolean }).hovered;
        const shift = pressed ? 2 : hovered ? -2 : 0;
        return [
          style,
          { transform: [{ translateX: shift }, { translateY: shift }] },
          web({ cursor: disabled ? "default" : "pointer", transitionDuration: "120ms" }),
        ];
      }}
    >
      <NeoCard offset={offset} style={cardStyle} {...cardProps}>
        {children}
      </NeoCard>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "relative" },
});
