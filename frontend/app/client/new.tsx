import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

import { authFetch } from "../../src/auth/AuthContext";
import { colors, spacing, radius } from "../../src/theme";

export default function NewClient() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [monthlyFee, setMonthlyFee] = useState("");
  const [dueDay, setDueDay] = useState("1");
  const [startingBalance, setStartingBalance] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!name.trim() || !phone.trim()) {
      setError("Nombre y teléfono son obligatorios");
      return;
    }
    const fee = parseFloat(monthlyFee || "0");
    const day = parseInt(dueDay || "1", 10);
    if (isNaN(fee) || fee <= 0) {
      setError("Mensualidad inválida");
      return;
    }
    if (isNaN(day) || day < 1 || day > 31) {
      setError("Día de vencimiento debe ser entre 1 y 31");
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch("/api/clients", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim() || null,
          monthly_fee: fee,
          due_day: day,
          starting_balance: parseFloat(startingBalance || "0") || 0,
          notes: notes.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        setError(err.detail || "Error");
        return;
      }
      router.back();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.root}
      testID="new-client-screen"
    >
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={styles.headerBar}>
          <Pressable testID="close-new-client" onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="close" size={22} color={colors.onSurface} />
          </Pressable>
          <Text style={styles.headerTitle}>Nuevo cliente</Text>
          <View style={{ width: 40 }} />
        </View>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Field
          label="Nombre completo *"
          value={name}
          onChangeText={setName}
          placeholder="Ej. Juan Pérez"
          testID="input-name"
        />
        <Field
          label="Teléfono (con código de país) *"
          value={phone}
          onChangeText={setPhone}
          placeholder="+52 55 1234 5678"
          keyboardType="phone-pad"
          testID="input-phone"
        />
        <Field
          label="Correo (opcional)"
          value={email}
          onChangeText={setEmail}
          placeholder="cliente@correo.com"
          keyboardType="email-address"
          autoCapitalize="none"
          testID="input-email"
        />
        <View style={{ flexDirection: "row", gap: spacing.md }}>
          <View style={{ flex: 2 }}>
            <Field
              label="Mensualidad ($) *"
              value={monthlyFee}
              onChangeText={setMonthlyFee}
              placeholder="1500.00"
              keyboardType="decimal-pad"
              testID="input-fee"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="Día venc. *"
              value={dueDay}
              onChangeText={setDueDay}
              placeholder="15"
              keyboardType="number-pad"
              testID="input-due-day"
            />
          </View>
        </View>
        <Field
          label="Saldo inicial (opcional)"
          value={startingBalance}
          onChangeText={setStartingBalance}
          placeholder="0.00"
          keyboardType="decimal-pad"
          testID="input-starting-balance"
        />
        <Field
          label="Notas (opcional)"
          value={notes}
          onChangeText={setNotes}
          placeholder="Dirección, comentarios..."
          multiline
          testID="input-notes"
        />
        {error && <Text style={styles.error}>{error}</Text>}
        <View style={{ height: spacing.lg }} />
      </ScrollView>

      <View style={styles.stickyFooter}>
        <Pressable
          testID="submit-new-client"
          onPress={submit}
          disabled={submitting}
          style={[styles.submit, submitting && { opacity: 0.6 }]}
        >
          {submitting ? (
            <ActivityIndicator color={colors.onBrand} />
          ) : (
            <Text style={styles.submitText}>Guardar cliente</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  autoCapitalize,
  testID,
}: any) {
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.onSurfaceTertiary}
        keyboardType={keyboardType || "default"}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        style={[styles.input, multiline && { minHeight: 80, textAlignVertical: "top" }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  headerBar: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "700" },
  form: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 120 },
  label: { color: colors.onSurfaceTertiary, fontSize: 11, textTransform: "uppercase" },
  input: {
    backgroundColor: colors.surfaceSecondary,
    color: colors.onSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
  },
  error: { color: colors.error, fontSize: 13 },
  stickyFooter: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  submit: {
    backgroundColor: colors.brand,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
  },
  submitText: { color: colors.onBrand, fontSize: 16, fontWeight: "700" },
});
