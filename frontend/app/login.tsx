import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  ImageBackground,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useAuth } from "../src/auth/AuthContext";
import { colors, spacing, radius } from "../src/theme";

const HERO =
  "https://images.unsplash.com/photo-1644088379091-d574269d422f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTV8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMGNvbm5lY3RlZCUyMG5ldHdvcmslMjBub2RlcyUyMGRhcmslMjBjeWFuJTIwYmFja2dyb3VuZHxlbnwwfHx8fDE3ODE2OTkwNDN8MA&ixlib=rb-4.1.0&q=85";

export default function LoginScreen() {
  const { signInWithGoogle, loading } = useAuth();
  const [signingIn, setSigningIn] = React.useState(false);

  const onPress = async () => {
    try {
      setSigningIn(true);
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <View style={styles.root} testID="login-screen">
      <ImageBackground source={{ uri: HERO }} style={styles.bg} resizeMode="cover">
        <LinearGradient
          colors={["rgba(13,14,21,0.3)", "rgba(13,14,21,0.85)", colors.surface]}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
          <View style={styles.topBlock}>
            <View style={styles.logoBadge} testID="brand-badge">
              <Ionicons name="planet" size={28} color={colors.brand} />
            </View>
            <Text style={styles.brand}>Starlink Pay</Text>
            <Text style={styles.tagline}>
              Gestión de cobros para tus clientes Starlink
            </Text>
          </View>

          <View style={styles.bottomBlock}>
            <View style={styles.featureRow}>
              <Feature icon="cash-outline" text="Control de deudas mensuales" />
              <Feature icon="logo-whatsapp" text="Recordatorios por WhatsApp" />
              <Feature icon="calendar-outline" text="Fechas de vencimiento personalizadas" />
            </View>

            <Pressable
              testID="google-signin-button"
              onPress={onPress}
              disabled={signingIn || loading}
              style={({ pressed }) => [
                styles.googleBtn,
                pressed && { opacity: 0.85 },
                signingIn && { opacity: 0.6 },
              ]}
            >
              {signingIn ? (
                <ActivityIndicator color={colors.onBrand} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={20} color={colors.onBrand} />
                  <Text style={styles.googleBtnText}>Continuar con Google</Text>
                </>
              )}
            </Pressable>
            <Text style={styles.disclaimer}>
              Al continuar aceptas la gestión segura de tu cuenta.
            </Text>
          </View>
        </SafeAreaView>
      </ImageBackground>
    </View>
  );
}

function Feature({ icon, text }: { icon: any; text: string }) {
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>
        <Ionicons name={icon} size={16} color={colors.brand} />
      </View>
      <Text style={styles.featureText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  bg: { flex: 1 },
  safe: { flex: 1, justifyContent: "space-between", padding: spacing.xl },
  topBlock: { marginTop: spacing.xxl, alignItems: "flex-start" },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.brand,
  },
  brand: {
    color: colors.onSurface,
    fontSize: 36,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  tagline: {
    color: colors.onSurfaceSecondary,
    fontSize: 16,
    marginTop: spacing.sm,
    maxWidth: 280,
  },
  bottomBlock: { gap: spacing.lg },
  featureRow: { gap: spacing.md, marginBottom: spacing.md },
  feature: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  featureIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  featureText: { color: colors.onSurfaceSecondary, fontSize: 14 },
  googleBtn: {
    backgroundColor: colors.brand,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  googleBtnText: {
    color: colors.onBrand,
    fontWeight: "700",
    fontSize: 16,
  },
  disclaimer: {
    color: colors.onSurfaceTertiary,
    fontSize: 12,
    textAlign: "center",
  },
});
