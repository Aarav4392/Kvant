import React, { useState } from "react";
import { TextInput, StyleSheet, View, Text, TextInputProps } from "react-native";
import { colors, radius, layout, web } from "@/src/theme";

type Props = TextInputProps & {
  label?: string;
  /** Message shown under the field, e.g. a validation hint. */
  hint?: string;
  testID?: string;
};

export function NeoInput({ label, hint, style, testID, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ width: "100%" }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        testID={testID}
        placeholderTextColor={colors.textSecondary}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          rest.multiline && styles.multiline,
          // Focus ring: the browser default outline clashes with the hard border.
          focused && styles.focused,
          focused ? web({ boxShadow: `0 0 0 3px ${colors.primary}` }) : null,
          web({ outlineStyle: "none", transitionDuration: "120ms" }),
          style,
        ]}
        {...rest}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.textPrimary,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: layout.touchTarget,
    // 16px keeps iOS Safari from zooming the viewport on focus.
    fontSize: 16,
    color: colors.textPrimary,
  },
  multiline: {
    minHeight: 120,
    textAlignVertical: "top",
    paddingTop: 12,
  },
  focused: {
    borderColor: colors.textPrimary,
    backgroundColor: colors.bg,
  },
  hint: {
    marginTop: 6,
    fontSize: 12,
    color: colors.textSecondary,
  },
});
