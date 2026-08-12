import React from "react";
import { Pressable, StyleProp, ViewStyle, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { colors, radius, layout, web } from "@/src/theme";

type Props = {
  name: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  size?: number;
  color?: string;
  /** Draws the neo-brutalist bordered surface behind the icon. */
  boxed?: boolean;
  label: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Icon-only control with a guaranteed 44dp touch target, plus hover/press
 * feedback on web where a bare icon gives no affordance.
 */
export function IconButton({
  name,
  onPress,
  size = 24,
  color = colors.textPrimary,
  boxed,
  label,
  disabled,
  style,
  testID,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed, ...state }) => [
        {
          minWidth: layout.touchTarget,
          minHeight: layout.touchTarget,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: boxed ? radius.md : radius.pill,
          opacity: disabled ? 0.45 : pressed ? 0.6 : 1,
        },
        boxed && {
          backgroundColor: colors.surface,
          borderWidth: 2,
          borderColor: colors.border,
        },
        // `hovered` is provided by react-native-web only.
        Platform.OS === "web" && (state as { hovered?: boolean }).hovered
          ? { backgroundColor: boxed ? colors.primary : colors.muted }
          : null,
        web({ cursor: disabled ? "not-allowed" : "pointer", transitionDuration: "150ms" }),
        style,
      ]}
    >
      <Ionicons name={name} size={size} color={color} />
    </Pressable>
  );
}
