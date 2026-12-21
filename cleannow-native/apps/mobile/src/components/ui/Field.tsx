import type { LucideIcon } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { fonts, makeStyles, radius, space, useColors } from "../../theme";
import { Txt } from "./Txt";

interface FieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  icon?: LucideIcon;
  right?: ReactNode;
}

export function Field({ label, error = null, icon: Icon, right, style, multiline, ...props }: FieldProps) {
  const styles = useStyles();
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Txt variant="smallStrong" color="muted">{label}</Txt>
      <View style={[styles.box, focused && styles.focused, error !== null && styles.invalid]}>
        {Icon ? <Icon size={19} color={colors.muted} /> : null}
        <TextInput
          {...props}
          multiline={multiline}
          accessibilityLabel={label}
          placeholderTextColor={colors.faint}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.multiline, style]}
        />
        {right}
      </View>
      {error !== null ? <Txt variant="small" color="danger" accessibilityLiveRegion="polite">{error}</Txt> : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  field: { gap: 6 },
  box: {
    minHeight: 52,
    paddingLeft: space.md,
    paddingRight: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: c.line,
    backgroundColor: c.card,
  },
  focused: { borderColor: c.brandText },
  invalid: { borderColor: c.danger },
  // 16 px : en dessous, Safari iOS zoome sur le champ. Le cadre porte déjà l'indication de focus.
  input: { flex: 1, minHeight: 48, paddingVertical: 0, fontFamily: fonts.body, fontSize: 16, color: c.ink, outlineWidth: 0, outlineStyle: "solid" },
  multiline: { minHeight: 84, paddingVertical: space.md, textAlignVertical: "top" },
}));
