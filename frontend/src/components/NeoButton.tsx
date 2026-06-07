import React from "react";
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ViewStyle,
  StyleProp,
  ActivityIndicator,
  View,
} from "react-native";
import { colors, radius } from "@/src/theme";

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
  return (
    <TouchableOpacity
      testID={testID}
      activeOpacity={0.85}
      onPress={onPress}
      disabled={disabled || loading}
      style={[
        {
          backgroundColor: bg,
          borderWidth: 2,
          borderColor: colors.border,
          borderRadius: radius.md,
          paddingVertical: small ? 10 : 14,
          paddingHorizontal: small ? 16 : 22,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          opacity: disabled ? 0.6 : 1,
          // Simple shadow using border offset simulation
          shadowColor: colors.border,
          shadowOffset: { width: 3, height: 3 },
          shadowOpacity: 1,
          shadowRadius: 0,
          // Android shadow
          elevation: 4,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon ? <View style={{ marginRight: 8 }}>{icon}</View> : null}
          <Text
            style={[
              styles.txt,
              { color: textColor, fontSize: small ? 14 : 16 },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  txt: {
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
});
