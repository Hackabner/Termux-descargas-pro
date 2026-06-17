import React, { useCallback, useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  KeyboardAwareScrollView,
  KeyboardStickyView,
} from "react-native-keyboard-controller";

import { api } from "@/src/api";
import { useToast } from "@/src/components/Toast";
import { Button, Field } from "@/src/components/common";
import { DateField } from "@/src/components/DateField";
import { C, F, R, S } from "@/src/theme";

export default function ClientForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [plan, setPlan] = useState("");
  const [currency, setCurrency] = useState("$");
  const [monthly, setMonthly] = useState("");
  const [initial, setInitial] = useState("");
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingClient, setLoadingClient] = useState(isEdit);

  const loadClient = useCallback(async () => {
    if (!id) return;
    try {
      const c = await api.client(id);
      setName(c.name);
      setPhone(c.phone);
      setEmail(c.email);
      setAddress(c.address);
      setPlan(c.plan_name);
      setCurrency(c.currency || "$");
      setMonthly(c.monthly_amount ? String(c.monthly_amount) : "");
      setDueDate(c.due_date);
      setNotes(c.notes);
    } catch {
      toast.show("No se pudo cargar el cliente", "error");
    } finally {
      setLoadingClient(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadClient();
  }, [loadClient]);

  const save = async () => {
    if (!name.trim()) {
      toast.show("El nombre es obligatorio", "error");
      return;
    }
    setBusy(true);
    const payload: any = {
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      plan_name: plan.trim(),
      currency: currency.trim() || "$",
      monthly_amount: parseFloat(monthly.replace(",", ".")) || 0,
      due_date: dueDate,
      notes: notes.trim(),
    };
    try {
      if (isEdit) {
        await api.updateClient(id!, payload);
        toast.show("Cliente actualizado", "success");
      } else {
        payload.initial_debt = initial ? parseFloat(initial.replace(",", ".")) : payload.monthly_amount;
        await api.createClient(payload);
        toast.show("Cliente agregado", "success");
      }
      router.back();
    } catch (e: any) {
      toast.show(e?.message || "Error al guardar", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: insets.top + S.sm }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} testID="form-close">
          <Ionicons name="close" size={22} color={C.onSurface} />
        </Pressable>
        <Text style={styles.topTitle}>{isEdit ? "Editar cliente" : "Nuevo cliente"}</Text>
        <View style={{ width: 44 }} />
      </View>

      <KeyboardAwareScrollView
        contentContainerStyle={{ padding: S.lg, paddingBottom: 120, gap: S.md }}
        bottomOffset={90}
        showsVerticalScrollIndicator={false}
      >
        <Field label="Nombre *" icon="person-outline" placeholder="Nombre del cliente" value={name} onChangeText={setName} testID="form-name" />
        <Field label="Teléfono (WhatsApp)" icon="logo-whatsapp" placeholder="Ej. 521234567890" keyboardType="phone-pad" value={phone} onChangeText={setPhone} testID="form-phone" />
        <Text style={styles.hint}>Incluye código de país para enviar por WhatsApp.</Text>
        <Field label="Correo" icon="mail-outline" placeholder="correo@ejemplo.com" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} testID="form-email" />
        <Field label="Dirección" icon="location-outline" placeholder="Dirección de instalación" value={address} onChangeText={setAddress} testID="form-address" />
        <Field label="Plan Starlink" icon="planet-outline" placeholder="Ej. Residencial" value={plan} onChangeText={setPlan} testID="form-plan" />

        <View style={styles.rowTwo}>
          <View style={{ width: 90 }}>
            <Field label="Moneda" placeholder="$" value={currency} onChangeText={setCurrency} testID="form-currency" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Cuota mensual" prefix={currency} placeholder="0.00" keyboardType="decimal-pad" value={monthly} onChangeText={setMonthly} testID="form-monthly" />
          </View>
        </View>

        {!isEdit && (
          <Field label="Deuda inicial" prefix={currency} placeholder="Por defecto = cuota mensual" keyboardType="decimal-pad" value={initial} onChangeText={setInitial} testID="form-initial" />
        )}

        <DateField value={dueDate} onChange={setDueDate} testID="form-due-date" />

        <Field label="Notas" icon="document-text-outline" placeholder="Notas internas" value={notes} onChangeText={setNotes} testID="form-notes" />
      </KeyboardAwareScrollView>

      <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>
        <View style={[styles.footer, { paddingBottom: insets.bottom + S.md }]}>
          <Button
            title={isEdit ? "Guardar cambios" : "Agregar cliente"}
            onPress={save}
            loading={busy || loadingClient}
            testID="form-save-button"
          />
        </View>
      </KeyboardStickyView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.surface },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: S.lg,
    paddingBottom: S.sm,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  topTitle: { color: C.onSurface, fontFamily: F.dSemibold, fontSize: 20 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  hint: { color: C.onSurface3, fontFamily: F.regular, fontSize: 12, marginTop: -S.xs },
  rowTwo: { flexDirection: "row", gap: S.md },
  footer: {
    paddingHorizontal: S.lg,
    paddingTop: S.md,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
});
