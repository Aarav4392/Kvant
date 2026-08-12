import React from "react";
import {
  Pressable,
  Text,
  StyleSheet,
  ViewStyle,
  StyleProp,
  ActivityIndicator,
  View,
  Platform,
} from "react-native";
import { colors, radius, layout, web } from "@/src/theme";

type Props = {
  title: string;
  onPress?: () => void;
  bg?: string;
  textColor?: string;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  icon?: React.ReactNode;
};

export function NeoButton({
  title,
  onPress,
  bg = colors.primary,
  textColor = colors.textPrimary,
  disabled,
  loading,
  small,
  style,
  testID,
  icon,
}: Props) {
  const inactive = disabled || loading;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed, ...state }) => {
        const hovered = Platform.OS === "web" && (state as { hovered?: boolean }).hovered;
        return [
          {
            backgroundColor: bg,
            borderWidth: 2,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingVertical: small ? 10 : 14,
            paddingHorizontal: small ? 16 : 22,
            minHeight: small ? 40 : layout.touchTarget,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
            // Hard shadow, nudged on interaction so the button feels physical.
            shadowColor: colors.border,
            shadowOffset: pressed ? { width: 1, height: 1 } : { width: 3, height: 3 },
            shadowOpacity: 1,
            shadowRadius: 0,
            elevation: pressed ? 2 : 4,
            transform: [{ translateY: pressed ? 2 : hovered && !inactive ? -2 : 0 }],
          },
          web({
            cursor: inactive ? "not-allowed" : "pointer",
            transitionDuration: "120ms",
            userSelect: "none",
          }),
          style,
        ];
      }}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon ? <View style={{ marginRight: 8 }}>{icon}</View> : null}
          <Text style={[styles.txt, { color: textColor, fontSize: small ? 14 : 16 }]} numberOfLines={1}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  txt: {
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    textAlign: "center",
  },
});
