import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C, F, R, S, STATUS, ClientStatus } from "@/src/theme";

export function StatusDot({ status, size = 8 }: { status: ClientStatus; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: STATUS[status].color,
      }}
    />
  );
}

export function StatusBadge({ status }: { status: ClientStatus }) {
  const s = STATUS[status];
  return (
    <View style={[styles.badge, { borderColor: s.color + "55" }]}>
      <StatusDot status={status} />
      <Text style={[styles.badgeText, { color: s.color }]}>{s.label}</Text>
    </View>
  );
}

type BtnProps = {
  title: string;
  onPress: () => void;
  variant?: "solid" | "outline" | "ghost" | "danger" | "whatsapp";
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  testID?: string;
};

export function Button({
  title,
  onPress,
  variant = "solid",
  icon,
  loading,
  disabled,
  style,
  testID,
}: BtnProps) {
  const isSolid = variant === "solid";
  const isWhatsapp = variant === "whatsapp";
  const isDanger = variant === "danger";
  const bg =
    isSolid ? C.brand : isWhatsapp ? C.whatsapp : isDanger ? "transparent" : "transparent";
  const fg =
    isSolid ? C.onInverse : isWhatsapp ? "#06351a" : isDanger ? C.error : C.onSurface;
  const borderColor =
    variant === "outline" ? C.borderStrong : isDanger ? C.error + "66" : "transparent";

  const handle = () => {
    if (disabled || loading) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  return (
    <Pressable
      testID={testID}
      onPress={handle}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg, borderColor, borderWidth: borderColor === "transparent" ? 0 : 1 },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
          <Text style={[styles.btnText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & {
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  prefix?: string;
};

export const Field = React.forwardRef<TextInput, FieldProps>(
  ({ label, icon, prefix, style, ...props }, ref) => {
    return (
      <View style={styles.fieldWrap}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <View style={styles.inputRow}>
          {icon ? <Ionicons name={icon} size={18} color={C.onSurface3} /> : null}
          {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
          <TextInput
            ref={ref}
            placeholderTextColor={C.onSurface3}
            style={[styles.input, style as any]}
            {...props}
          />
        </View>
      </View>
    );
  },
);
Field.displayName = "Field";

export function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.empty} testID="empty-state">
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={32} color={C.onSurface3} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySub}>{subtitle}</Text> : null}
    </View>
  );
}

export function Skeleton({ height = 64, style }: { height?: number; style?: ViewStyle }) {
  return <View style={[styles.skeleton, { height }, style]} />;
}

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.4 }]}>{initials || "?"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.xs,
    paddingHorizontal: S.sm,
    paddingVertical: 4,
    borderRadius: R.pill,
    borderWidth: 1,
  },
  badgeText: { fontFamily: F.semibold, fontSize: 11, letterSpacing: 0.4, textTransform: "uppercase" },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: S.sm,
    height: 52,
    borderRadius: R.md,
    paddingHorizontal: S.lg,
  },
  btnText: { fontFamily: F.semibold, fontSize: 16, letterSpacing: 0.2 },
  fieldWrap: { gap: S.xs },
  label: {
    color: C.onSurface3,
    fontFamily: F.medium,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.sm,
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.md,
    paddingHorizontal: S.md,
    height: 52,
  },
  prefix: { color: C.onSurface, fontFamily: F.semibold, fontSize: 16 },
  input: { flex: 1, color: C.onSurface, fontFamily: F.medium, fontSize: 16, height: "100%" },
  empty: { alignItems: "center", justifyContent: "center", paddingVertical: S.xxxl, gap: S.sm },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.surface2,
    borderColor: C.border,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: S.sm,
  },
  emptyTitle: { color: C.onSurface, fontFamily: F.dSemibold, fontSize: 22 },
  emptySub: { color: C.onSurface3, fontFamily: F.regular, fontSize: 14, textAlign: "center", maxWidth: 280 },
  skeleton: { backgroundColor: C.surface2, borderRadius: R.md, marginBottom: S.sm },
  avatar: {
    backgroundColor: C.surface3,
    borderColor: C.border,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: C.onSurface, fontFamily: F.dSemibold },
});
