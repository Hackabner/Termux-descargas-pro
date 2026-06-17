import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useAuth } from "../../src/auth/AuthContext";
import { colors, spacing, radius } from "../../src/theme";

export default function Profile() {
  const { user, signOut } = useAuth();

  return (
    <View style={styles.root} testID="profile-screen">
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={styles.headerBar}>
          <Text style={styles.headerTitle}>Perfil</Text>
        </View>
      </SafeAreaView>

      <View style={styles.body}>
        <View style={styles.card}>
          {user?.picture ? (
            <Image source={{ uri: user.picture }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Ionicons name="person" size={32} color={colors.onSurface} />
            </View>
          )}
          <Text style={styles.name}>{user?.name || "—"}</Text>
          <Text style={styles.email}>{user?.email || ""}</Text>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Ionicons name="shield-checkmark-outline" size={18} color={colors.brand} />
            <Text style={styles.infoText}>Sesión segura vinculada a Google</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="cloud-outline" size={18} color={colors.brand} />
            <Text style={styles.infoText}>Datos sincronizados en la nube</Text>
          </View>
        </View>

        <Pressable
          testID="logout-button"
          onPress={signOut}
          style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.8 }]}
        >
          <Ionicons name="log-out-outline" size={18} color={colors.error} />
          <Text style={styles.logoutText}>Cerrar sesión</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  headerBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  body: { padding: spacing.lg, gap: spacing.lg },
  card: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: colors.brand,
  },
  avatarFallback: {
    backgroundColor: colors.surfaceTertiary,
    alignItems: "center",
    justifyContent: "center",
  },
  name: { color: colors.onSurface, fontSize: 18, fontWeight: "700", marginTop: spacing.sm },
  email: { color: colors.onSurfaceTertiary, fontSize: 13 },
  infoCard: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  infoText: { color: colors.onSurfaceSecondary, fontSize: 13 },
  logoutBtn: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingVertical: spacing.lg,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.error,
  },
  logoutText: { color: colors.error, fontWeight: "700", fontSize: 14 },
});
