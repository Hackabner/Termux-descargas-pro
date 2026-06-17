import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Platform,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardAwareScrollView,
} from "react-native-keyboard-controller";

import { useAuth } from "@/src/context/AuthContext";
import { useToast } from "@/src/components/Toast";
import { Button, Field } from "@/src/components/common";
import { ApiError } from "@/src/api";
import { C, F, R, S } from "@/src/theme";

const HERO =
  "https://images.unsplash.com/photo-1709625862266-014ef072fd93?crop=entropy&cs=srgb&fm=jpg&q=85&w=1200";

export default function Login() {
  const insets = useSafeAreaInsets();
  const { loginEmail, registerEmail, startGoogleLogin } = useAuth();
  const toast = useToast();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) {
      toast.show("Ingresa correo y contraseña", "error");
      return;
    }
    if (mode === "register" && !name.trim()) {
      toast.show("Ingresa tu nombre", "error");
      return;
    }
    setLoading(true);
    try {
      if (mode === "login") await loginEmail(email.trim(), password);
      else await registerEmail(name.trim(), email.trim(), password);
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "No se pudo conectar";
      toast.show(msg, "error");
    } finally {
      setLoading(false);
    }
  };

  const google = async () => {
    setGoogleLoading(true);
    try {
      await startGoogleLogin();
    } catch (e) {
      toast.show("No se pudo iniciar con Google", "error");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <View style={styles.root}>
      <Image source={{ uri: HERO }} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient
        colors={["rgba(5,5,5,0.2)", "rgba(5,5,5,0.85)", C.surface]}
        locations={[0, 0.55, 0.9]}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAwareScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + S.xxxl }]}
        bottomOffset={24}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandTop}>
          <View style={styles.logoMark}>
            <Ionicons name="planet" size={22} color={C.onInverse} />
          </View>
          <Text style={styles.brandName}>STARPAY</Text>
          <Text style={styles.brandTag}>Gestión de cobros · Starlink</Text>
        </View>

        <View style={{ flex: 1 }} />

        <View style={styles.card}>
          <Text style={styles.title}>
            {mode === "login" ? "Bienvenido de nuevo" : "Crea tu cuenta"}
          </Text>
          <Text style={styles.subtitle}>
            {mode === "login"
              ? "Administra las deudas de tus clientes"
              : "Empieza a controlar pagos en segundos"}
          </Text>

          <View style={{ gap: S.md, marginTop: S.lg }}>
            {mode === "register" && (
              <Field
                label="Nombre"
                icon="person-outline"
                placeholder="Tu nombre"
                value={name}
                onChangeText={setName}
                testID="login-name-input"
              />
            )}
            <Field
              label="Correo"
              icon="mail-outline"
              placeholder="tucorreo@ejemplo.com"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              testID="login-email-input"
            />
            <Field
              label="Contraseña"
              icon="lock-closed-outline"
              placeholder="••••••••"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              testID="login-password-input"
            />
          </View>

          <Button
            title={mode === "login" ? "Ingresar" : "Crear cuenta"}
            onPress={submit}
            loading={loading}
            style={{ marginTop: S.lg }}
            testID="login-submit-button"
          />

          <View style={styles.divider}>
            <View style={styles.line} />
            <Text style={styles.dividerText}>o</Text>
            <View style={styles.line} />
          </View>

          <Pressable
            onPress={google}
            disabled={googleLoading}
            style={({ pressed }) => [styles.google, pressed && { opacity: 0.85 }]}
            testID="login-google-button"
          >
            <Ionicons name="logo-google" size={18} color={C.onSurface} />
            <Text style={styles.googleText}>
              {googleLoading ? "Conectando…" : "Continuar con Google"}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setMode(mode === "login" ? "register" : "login")}
            style={styles.switch}
            testID="login-switch-mode"
          >
            <Text style={styles.switchText}>
              {mode === "login" ? "¿No tienes cuenta? " : "¿Ya tienes cuenta? "}
              <Text style={styles.switchAccent}>
                {mode === "login" ? "Regístrate" : "Inicia sesión"}
              </Text>
            </Text>
          </Pressable>
        </View>
        <View style={{ height: insets.bottom + S.lg }} />
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.surface },
  scroll: { flexGrow: 1, paddingHorizontal: S.lg },
  brandTop: { alignItems: "center", gap: S.xs },
  logoMark: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: C.brand,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: S.sm,
  },
  brandName: {
    color: C.onSurface,
    fontFamily: F.dBold,
    fontSize: 34,
    letterSpacing: 4,
  },
  brandTag: { color: C.onSurface3, fontFamily: F.medium, fontSize: 13, letterSpacing: 1 },
  card: {
    backgroundColor: C.surface2,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.lg,
    padding: S.xl,
  },
  title: { color: C.onSurface, fontFamily: F.dSemibold, fontSize: 28, letterSpacing: 0.3 },
  subtitle: { color: C.onSurface3, fontFamily: F.regular, fontSize: 14, marginTop: 2 },
  divider: { flexDirection: "row", alignItems: "center", gap: S.md, marginVertical: S.lg },
  line: { flex: 1, height: 1, backgroundColor: C.border },
  dividerText: { color: C.onSurface3, fontFamily: F.medium, fontSize: 13 },
  google: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: S.sm,
    height: 52,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.borderStrong,
    backgroundColor: C.surface,
  },
  googleText: { color: C.onSurface, fontFamily: F.semibold, fontSize: 15 },
  switch: { alignItems: "center", marginTop: S.lg },
  switchText: { color: C.onSurface3, fontFamily: F.regular, fontSize: 14 },
  switchAccent: { color: C.onSurface, fontFamily: F.semibold },
});
