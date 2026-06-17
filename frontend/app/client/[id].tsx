import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { api, Client, Txn } from "@/src/api";
import { useToast } from "@/src/components/Toast";
import { Sheet } from "@/src/components/Sheet";
import { Button, StatusBadge } from "@/src/components/common";
import { C, F, R, S, money, fdate, daysUntil } from "@/src/theme";

type Detail = Client & { transactions: Txn[] };

export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();

  const [data, setData] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [paySheet, setPaySheet] = useState(false);
  const [chargeSheet, setChargeSheet] = useState(false);
  const [waSheet, setWaSheet] = useState(false);
  const [delSheet, setDelSheet] = useState(false);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [waMsg, setWaMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.client(id);
      setData(d);
    } catch {
      toast.show("No se pudo cargar el cliente", "error");
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const buildWaMessage = (c: Detail) => {
    const venc = c.due_date ? `con vencimiento el ${fdate(c.due_date)}` : "";
    return `Hola ${c.name}, te saludamos del servicio Starlink. Te recordamos tu pago pendiente de ${money(
      c.balance,
      c.currency,
    )} ${venc}. Agradecemos tu pago puntual. ¡Gracias!`.replace(/\s+/g, " ").trim();
  };

  const openWa = () => {
    if (!data) return;
    setWaMsg(buildWaMessage(data));
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setWaSheet(true);
  };

  const sendWa = async () => {
    if (!data) return;
    const digits = (data.phone || "").replace(/[^0-9]/g, "");
    if (!digits) {
      toast.show("Este cliente no tiene teléfono", "error");
      return;
    }
    const url = `https://wa.me/${digits}?text=${encodeURIComponent(waMsg)}`;
    setWaSheet(false);
    try {
      await Linking.openURL(url);
    } catch {
      toast.show("No se pudo abrir WhatsApp", "error");
    }
  };

  const submitPayment = async () => {
    const amt = parseFloat(amount.replace(",", "."));
    if (!amt || amt <= 0) {
      toast.show("Ingresa un monto válido", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await api.addPayment(id, amt, note);
      setData((p) => (p ? { ...p, balance: res.client.balance, status: res.client.status, transactions: [res.transaction, ...p.transactions] } : p));
      if (Platform.OS !== "web") Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      toast.show("Pago registrado", "success");
      setPaySheet(false);
      setAmount("");
      setNote("");
    } catch (e: any) {
      toast.show(e?.message || "Error al registrar", "error");
    } finally {
      setBusy(false);
    }
  };

  const submitCharge = async () => {
    const amt = parseFloat(amount.replace(",", "."));
    if (!amt || amt <= 0) {
      toast.show("Ingresa un monto válido", "error");
      return;
    }
    setBusy(true);
    try {
      const res = await api.addCharge(id, amt, note);
      setData((p) => (p ? { ...p, balance: res.client.balance, status: res.client.status, transactions: [res.transaction, ...p.transactions] } : p));
      toast.show("Deuda agregada", "success");
      setChargeSheet(false);
      setAmount("");
      setNote("");
    } catch (e: any) {
      toast.show(e?.message || "Error", "error");
    } finally {
      setBusy(false);
    }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      await api.deleteClient(id);
      toast.show("Cliente eliminado", "success");
      router.back();
    } catch {
      toast.show("No se pudo eliminar", "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.onSurface} />
      </View>
    );
  }

  const dleft = daysUntil(data.due_date);

  return (
    <View style={styles.root}>
      {/* Header */}
      <View style={[styles.topBar, { paddingTop: insets.top + S.sm }]}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} testID="back-button">
          <Ionicons name="chevron-back" size={22} color={C.onSurface} />
        </Pressable>
        <View style={{ flexDirection: "row", gap: S.sm }}>
          <Pressable
            onPress={() => router.push(`/client/form?id=${id}`)}
            style={styles.iconBtn}
            testID="edit-client-button"
          >
            <Ionicons name="create-outline" size={20} color={C.onSurface} />
          </Pressable>
          <Pressable onPress={() => setDelSheet(true)} style={styles.iconBtn} testID="delete-client-button">
            <Ionicons name="trash-outline" size={20} color={C.error} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: insets.bottom + 120 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.name} testID="detail-client-name">{data.name}</Text>
        {data.plan_name ? <Text style={styles.plan}>{data.plan_name}</Text> : null}

        {/* Debt hero */}
        <View style={styles.hero}>
          <Text style={styles.heroLabel}>Saldo actual</Text>
          <Text
            style={[styles.heroValue, { color: data.balance > 0 ? C.onSurface : C.success }]}
            testID="detail-balance"
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {money(data.balance, data.currency)}
          </Text>
          <View style={styles.heroMeta}>
            <StatusBadge status={data.status} />
            <Text style={styles.heroDue}>
              {data.due_date
                ? data.status === "overdue" && dleft !== null
                  ? `Venció hace ${Math.abs(dleft)} días`
                  : `Vence ${fdate(data.due_date)}`
                : "Sin fecha de vencimiento"}
            </Text>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <Button title="Registrar pago" icon="cash-outline" onPress={() => setPaySheet(true)} style={{ flex: 1 }} testID="open-payment-button" />
          <Button title="WhatsApp" icon="logo-whatsapp" variant="whatsapp" onPress={openWa} style={{ flex: 1 }} testID="whatsapp-button" />
        </View>
        <Button title="Agregar deuda mensual" icon="add-circle-outline" variant="outline" onPress={() => setChargeSheet(true)} style={{ marginTop: S.sm }} testID="open-charge-button" />

        {/* Contact */}
        <View style={styles.infoCard}>
          <InfoRow icon="call-outline" label="Teléfono" value={data.phone || "—"} />
          <View style={styles.sep} />
          <InfoRow icon="mail-outline" label="Correo" value={data.email || "—"} />
          <View style={styles.sep} />
          <InfoRow icon="location-outline" label="Dirección" value={data.address || "—"} />
          <View style={styles.sep} />
          <InfoRow icon="repeat-outline" label="Cuota mensual" value={money(data.monthly_amount, data.currency)} />
        </View>

        {/* History */}
        <Text style={styles.histTitle}>Historial</Text>
        {data.transactions.length === 0 ? (
          <Text style={styles.histEmpty}>Sin movimientos todavía.</Text>
        ) : (
          <View style={{ gap: S.sm }}>
            {data.transactions.map((t) => {
              const isPay = t.type === "payment";
              return (
                <View key={t.id} style={styles.txn} testID={`txn-${t.id}`}>
                  <View style={[styles.txnIcon, { backgroundColor: (isPay ? C.success : C.error) + "1f" }]}>
                    <Ionicons name={isPay ? "arrow-down" : "arrow-up"} size={16} color={isPay ? C.success : C.error} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txnNote} numberOfLines={1}>{t.note || (isPay ? "Pago" : "Deuda")}</Text>
                    <Text style={styles.txnDate}>{fdate(t.date)}</Text>
                  </View>
                  <Text style={[styles.txnAmount, { color: isPay ? C.success : C.onSurface }]}>
                    {isPay ? "+" : "−"}
                    {money(t.amount, data.currency)}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Payment sheet */}
      <AmountSheet
        visible={paySheet}
        onClose={() => setPaySheet(false)}
        title="Registrar pago"
        currency={data.currency}
        amount={amount}
        setAmount={setAmount}
        note={note}
        setNote={setNote}
        notePlaceholder="Ej. Efectivo, transferencia…"
        confirmLabel="Confirmar pago"
        onConfirm={submitPayment}
        busy={busy}
        quick={[data.balance, data.monthly_amount]}
        accent={C.success}
        testID="payment-sheet"
      />

      {/* Charge sheet */}
      <AmountSheet
        visible={chargeSheet}
        onClose={() => setChargeSheet(false)}
        title="Agregar deuda"
        currency={data.currency}
        amount={amount}
        setAmount={setAmount}
        note={note}
        setNote={setNote}
        notePlaceholder="Ej. Cuota Junio"
        confirmLabel="Agregar deuda"
        onConfirm={submitCharge}
        busy={busy}
        quick={[data.monthly_amount]}
        accent={C.onSurface}
        testID="charge-sheet"
      />

      {/* WhatsApp sheet */}
      <Sheet visible={waSheet} onClose={() => setWaSheet(false)} title="Recordatorio WhatsApp" testID="whatsapp-sheet">
        <Text style={styles.waLabel}>Mensaje (editable)</Text>
        <TextInput
          value={waMsg}
          onChangeText={setWaMsg}
          multiline
          style={styles.waInput}
          testID="whatsapp-message-input"
        />
        <Text style={styles.waTo}>Se enviará a: {data.phone || "sin teléfono"}</Text>
        <Button title="Enviar por WhatsApp" icon="logo-whatsapp" variant="whatsapp" onPress={sendWa} style={{ marginTop: S.md }} testID="send-whatsapp-button" />
      </Sheet>

      {/* Delete confirm */}
      <Sheet visible={delSheet} onClose={() => setDelSheet(false)} title="Eliminar cliente" testID="delete-sheet">
        <Text style={styles.delText}>
          ¿Seguro que deseas eliminar a {data.name}? Se borrará su historial de pagos. Esta acción no se puede deshacer.
        </Text>
        <Button title="Eliminar definitivamente" variant="danger" icon="trash-outline" onPress={doDelete} loading={busy} style={{ marginTop: S.lg }} testID="confirm-delete-button" />
        <Button title="Cancelar" variant="ghost" onPress={() => setDelSheet(false)} />
      </Sheet>
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Ionicons name={icon} size={18} color={C.onSurface3} />
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function AmountSheet(props: {
  visible: boolean;
  onClose: () => void;
  title: string;
  currency: string;
  amount: string;
  setAmount: (v: string) => void;
  note: string;
  setNote: (v: string) => void;
  notePlaceholder: string;
  confirmLabel: string;
  onConfirm: () => void;
  busy: boolean;
  quick: number[];
  accent: string;
  testID: string;
}) {
  const quickVals = props.quick.filter((q) => q && q > 0);
  return (
    <Sheet visible={props.visible} onClose={props.onClose} title={props.title} testID={props.testID}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.amountBox}>
          <Text style={[styles.amountPrefix, { color: props.accent }]}>{props.currency}</Text>
          <TextInput
            value={props.amount}
            onChangeText={props.setAmount}
            placeholder="0.00"
            placeholderTextColor={C.onSurface3}
            keyboardType="decimal-pad"
            autoFocus
            style={[styles.amountInput, { color: props.accent }]}
            testID={`${props.testID}-amount`}
          />
        </View>
        {quickVals.length > 0 && (
          <View style={styles.quickRow}>
            {quickVals.map((q, i) => (
              <Pressable key={i} onPress={() => props.setAmount(String(q))} style={styles.quickChip} testID={`${props.testID}-quick-${i}`}>
                <Text style={styles.quickText}>{money(q, props.currency)}</Text>
              </Pressable>
            ))}
          </View>
        )}
        <TextInput
          value={props.note}
          onChangeText={props.setNote}
          placeholder={props.notePlaceholder}
          placeholderTextColor={C.onSurface3}
          style={styles.noteInput}
          testID={`${props.testID}-note`}
        />
        <Button title={props.confirmLabel} onPress={props.onConfirm} loading={props.busy} style={{ marginTop: S.md }} testID={`${props.testID}-confirm`} />
      </KeyboardAvoidingView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.surface },
  center: { flex: 1, backgroundColor: C.surface, alignItems: "center", justifyContent: "center" },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: S.lg,
    paddingBottom: S.sm,
  },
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
  name: { color: C.onSurface, fontFamily: F.dBold, fontSize: 34, letterSpacing: 0.3, marginTop: S.sm },
  plan: { color: C.onSurface3, fontFamily: F.medium, fontSize: 14, marginTop: 2 },
  hero: {
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.lg,
    padding: S.xl,
    marginTop: S.lg,
    alignItems: "center",
  },
  heroLabel: { color: C.onSurface3, fontFamily: F.semibold, fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  heroValue: { fontFamily: F.dBold, fontSize: 56, letterSpacing: 0.5, marginVertical: S.xs },
  heroMeta: { flexDirection: "row", alignItems: "center", gap: S.sm, flexWrap: "wrap", justifyContent: "center" },
  heroDue: { color: C.onSurface3, fontFamily: F.medium, fontSize: 13 },
  actions: { flexDirection: "row", gap: S.sm, marginTop: S.lg },
  infoCard: {
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.lg,
    paddingHorizontal: S.lg,
    marginTop: S.lg,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: S.md, paddingVertical: S.md },
  infoLabel: { color: C.onSurface3, fontFamily: F.medium, fontSize: 13, width: 110 },
  infoValue: { color: C.onSurface, fontFamily: F.semibold, fontSize: 15, flex: 1, textAlign: "right" },
  sep: { height: 1, backgroundColor: C.divider },
  histTitle: { color: C.onSurface, fontFamily: F.dSemibold, fontSize: 22, marginTop: S.xl, marginBottom: S.md },
  histEmpty: { color: C.onSurface3, fontFamily: F.regular, fontSize: 14 },
  txn: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.md,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    padding: S.md,
  },
  txnIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  txnNote: { color: C.onSurface, fontFamily: F.semibold, fontSize: 15 },
  txnDate: { color: C.onSurface3, fontFamily: F.regular, fontSize: 12 },
  txnAmount: { fontFamily: F.dSemibold, fontSize: 20 },
  amountBox: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: S.xs, paddingVertical: S.md },
  amountPrefix: { fontFamily: F.dBold, fontSize: 36 },
  amountInput: { fontFamily: F.dBold, fontSize: 52, minWidth: 120, textAlign: "center" },
  quickRow: { flexDirection: "row", gap: S.sm, justifyContent: "center", marginBottom: S.md, flexWrap: "wrap" },
  quickChip: {
    backgroundColor: C.surface3,
    borderRadius: R.pill,
    paddingHorizontal: S.md,
    paddingVertical: S.sm,
  },
  quickText: { color: C.onSurface, fontFamily: F.semibold, fontSize: 13 },
  noteInput: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: S.md,
    height: 50,
    color: C.onSurface,
    fontFamily: F.medium,
    fontSize: 15,
  },
  waLabel: { color: C.onSurface3, fontFamily: F.medium, fontSize: 12, letterSpacing: 0.6, textTransform: "uppercase", marginBottom: S.xs },
  waInput: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    padding: S.md,
    minHeight: 120,
    color: C.onSurface,
    fontFamily: F.regular,
    fontSize: 15,
    textAlignVertical: "top",
  },
  waTo: { color: C.onSurface3, fontFamily: F.medium, fontSize: 13, marginTop: S.sm },
  delText: { color: C.onSurface2, fontFamily: F.regular, fontSize: 15, lineHeight: 22 },
});
