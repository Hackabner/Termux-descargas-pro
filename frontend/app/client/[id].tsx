import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Linking,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ImageBackground,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import { authFetch } from "../../src/auth/AuthContext";
import { colors, spacing, radius, fmtCurrency, fmtDate } from "../../src/theme";

const COVER =
  "https://images.unsplash.com/photo-1557264337-e8a93017fe92?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjY2NzF8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMGZ1dHVyaXN0aWMlMjBkZWVwJTIwc3BhY2UlMjBkYXJrJTIwYmFja2dyb3VuZHxlbnwwfHx8fDE3ODE2OTkwNDN8MA&ixlib=rb-4.1.0&q=85";

type Client = {
  client_id: string;
  name: string;
  phone: string;
  email?: string;
  monthly_fee: number;
  due_day: number;
  balance: number;
  next_due_date: string;
  notes?: string;
};

type Debt = {
  debt_id: string;
  period: string;
  amount: number;
  paid_amount: number;
  due_date: string;
  status: string;
  description?: string;
};

type Payment = {
  payment_id: string;
  amount: number;
  method: string;
  note?: string;
  created_at: string;
};

export default function ClientDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<"debts" | "payments">("debts");
  const [client, setClient] = useState<Client | null>(null);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPay, setShowPay] = useState(false);
  const [showDebt, setShowDebt] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [cRes, dRes, pRes] = await Promise.all([
        authFetch(`/api/clients/${id}`),
        authFetch(`/api/debts?client_id=${id}`),
        authFetch(`/api/payments?client_id=${id}`),
      ]);
      if (cRes.ok) setClient(await cRes.json());
      if (dRes.ok) setDebts(await dRes.json());
      if (pRes.ok) setPayments(await pRes.json());
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openWhatsapp = useCallback(async () => {
    if (!id) return;
    const res = await authFetch(`/api/whatsapp/${id}`);
    if (!res.ok) return;
    const json = await res.json();
    Linking.openURL(json.url).catch(() => {});
  }, [id]);

  const deleteClient = useCallback(async () => {
    if (!id) return;
    await authFetch(`/api/clients/${id}`, { method: "DELETE" });
    router.back();
  }, [id, router]);

  return (
    <View style={styles.root} testID="client-detail-screen">
      <ImageBackground source={{ uri: COVER }} style={styles.cover}>
        <LinearGradient
          colors={["rgba(13,14,21,0.3)", "rgba(13,14,21,0.95)", colors.surface]}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView edges={["top"]}>
          <View style={styles.topBar}>
            <Pressable
              testID="back-button"
              onPress={() => router.back()}
              style={styles.iconBtn}
            >
              <Ionicons name="arrow-back" size={22} color={colors.onSurface} />
            </Pressable>
            <Pressable testID="delete-client-button" onPress={deleteClient} style={styles.iconBtn}>
              <Ionicons name="trash-outline" size={20} color={colors.error} />
            </Pressable>
          </View>
        </SafeAreaView>
        <View style={styles.profileBlock}>
          <Text style={styles.profileName}>{client?.name || "—"}</Text>
          <Text style={styles.profilePhone}>{client?.phone}</Text>
          <Text style={styles.balanceLabel}>Saldo pendiente</Text>
          <Text
            style={[
              styles.balanceValue,
              { color: (client?.balance ?? 0) > 0 ? colors.error : colors.success },
            ]}
            testID="client-balance"
          >
            {fmtCurrency(client?.balance ?? 0)}
          </Text>
          <Text style={styles.metaLine}>
            Mensualidad {fmtCurrency(client?.monthly_fee ?? 0)} · vence el día {client?.due_day} · próximo:{" "}
            {fmtDate(client?.next_due_date)}
          </Text>
        </View>
      </ImageBackground>

      <View style={styles.tabs}>
        <Pressable
          testID="tab-debts"
          onPress={() => setTab("debts")}
          style={[styles.tab, tab === "debts" && styles.tabActive]}
        >
          <Text style={[styles.tabText, tab === "debts" && styles.tabTextActive]}>
            Deudas ({debts.length})
          </Text>
        </Pressable>
        <Pressable
          testID="tab-payments-tab"
          onPress={() => setTab("payments")}
          style={[styles.tab, tab === "payments" && styles.tabActive]}
        >
          <Text style={[styles.tabText, tab === "payments" && styles.tabTextActive]}>
            Pagos ({payments.length})
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 120 }]}
      >
        {loading ? (
          <ActivityIndicator color={colors.brand} />
        ) : tab === "debts" ? (
          debts.length === 0 ? (
            <Text style={styles.empty}>Sin deudas registradas. Toca el botón + para añadir.</Text>
          ) : (
            debts.map((d) => (
              <View key={d.debt_id} style={styles.row} testID={`debt-${d.debt_id}`}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{d.description || d.period}</Text>
                  <Text style={styles.rowMeta}>
                    Vence {fmtDate(d.due_date)} ·{" "}
                    <Text style={{ color: statusColor(d.status) }}>{statusLabel(d.status)}</Text>
                  </Text>
                </View>
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={styles.rowAmount}>{fmtCurrency(d.amount)}</Text>
                  {d.paid_amount > 0 && (
                    <Text style={styles.rowSubAmount}>Pagado: {fmtCurrency(d.paid_amount)}</Text>
                  )}
                </View>
              </View>
            ))
          )
        ) : payments.length === 0 ? (
          <Text style={styles.empty}>Aún no se han registrado pagos.</Text>
        ) : (
          payments.map((p) => (
            <View key={p.payment_id} style={styles.row} testID={`payment-${p.payment_id}`}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{p.method}</Text>
                <Text style={styles.rowMeta}>
                  {fmtDate(p.created_at)}
                  {p.note ? ` · ${p.note}` : ""}
                </Text>
              </View>
              <Text style={[styles.rowAmount, { color: colors.success }]}>
                +{fmtCurrency(p.amount)}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      {/* Sticky actions */}
      <View
        style={[
          styles.stickyActions,
          { paddingBottom: Math.max(insets.bottom, spacing.md) },
        ]}
      >
        <Pressable
          testID="open-debt-button"
          onPress={() => setShowDebt(true)}
          style={styles.secondaryBtn}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.brand} />
          <Text style={styles.secondaryBtnText}>Deuda</Text>
        </Pressable>
        <Pressable
          testID="whatsapp-button"
          onPress={openWhatsapp}
          style={styles.secondaryBtn}
        >
          <Ionicons name="logo-whatsapp" size={18} color={colors.success} />
          <Text style={[styles.secondaryBtnText, { color: colors.onSurface }]}>WhatsApp</Text>
        </Pressable>
        <Pressable
          testID="open-pay-button"
          onPress={() => setShowPay(true)}
          style={styles.primaryBtn}
        >
          <Ionicons name="cash" size={18} color={colors.onBrand} />
          <Text style={styles.primaryBtnText}>Pago</Text>
        </Pressable>
      </View>

      <PaymentModal
        visible={showPay}
        onClose={() => setShowPay(false)}
        clientId={id as string}
        suggested={client?.balance ?? 0}
        onSuccess={() => {
          setShowPay(false);
          load();
        }}
      />
      <DebtModal
        visible={showDebt}
        onClose={() => setShowDebt(false)}
        clientId={id as string}
        suggested={client?.monthly_fee ?? 0}
        onSuccess={() => {
          setShowDebt(false);
          load();
        }}
      />
    </View>
  );
}

function statusColor(s: string) {
  if (s === "paid") return colors.success;
  if (s === "partial") return colors.warning;
  return colors.error;
}
function statusLabel(s: string) {
  if (s === "paid") return "Pagado";
  if (s === "partial") return "Parcial";
  return "Pendiente";
}

function PaymentModal({
  visible,
  onClose,
  clientId,
  suggested,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  clientId: string;
  suggested: number;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("efectivo");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (visible) {
      setAmount(suggested > 0 ? String(suggested) : "");
      setNote("");
      setMethod("efectivo");
    }
  }, [visible, suggested]);

  const submit = async () => {
    const value = parseFloat(amount);
    if (isNaN(value) || value <= 0) return;
    setSubmitting(true);
    try {
      await authFetch("/api/payments", {
        method: "POST",
        body: JSON.stringify({ client_id: clientId, amount: value, method, note }),
      });
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={modalStyles.overlay}
      >
        <Pressable style={modalStyles.backdrop} onPress={onClose} />
        <View style={modalStyles.sheet} testID="payment-modal">
          <View style={modalStyles.handle} />
          <Text style={modalStyles.title}>Registrar pago</Text>
          <Text style={modalStyles.label}>Monto</Text>
          <TextInput
            testID="payment-amount-input"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={modalStyles.bigInput}
          />
          <Text style={modalStyles.label}>Método</Text>
          <View style={modalStyles.chipRow}>
            {["efectivo", "transferencia", "tarjeta"].map((m) => (
              <Pressable
                key={m}
                testID={`method-${m}`}
                onPress={() => setMethod(m)}
                style={[modalStyles.chip, method === m && modalStyles.chipActive]}
              >
                <Text style={[modalStyles.chipText, method === m && modalStyles.chipTextActive]}>
                  {m}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={modalStyles.label}>Nota (opcional)</Text>
          <TextInput
            testID="payment-note-input"
            value={note}
            onChangeText={setNote}
            placeholder="Referencia, comentario..."
            placeholderTextColor={colors.onSurfaceTertiary}
            style={modalStyles.input}
          />
          <Pressable
            testID="confirm-payment-button"
            onPress={submit}
            disabled={submitting}
            style={[modalStyles.submit, submitting && { opacity: 0.6 }]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.onBrand} />
            ) : (
              <Text style={modalStyles.submitText}>Confirmar pago</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function DebtModal({
  visible,
  onClose,
  clientId,
  suggested,
  onSuccess,
}: {
  visible: boolean;
  onClose: () => void;
  clientId: string;
  suggested: number;
  onSuccess: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [period, setPeriod] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (visible) {
      const d = new Date();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      setPeriod(`${d.getFullYear()}-${m}`);
      setAmount(suggested > 0 ? String(suggested) : "");
      setDescription("");
      setError(null);
    }
  }, [visible, suggested]);

  const submit = async () => {
    const value = parseFloat(amount);
    if (isNaN(value) || value <= 0) {
      setError("Monto inválido");
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(period)) {
      setError("Periodo debe ser YYYY-MM");
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch("/api/debts", {
        method: "POST",
        body: JSON.stringify({
          client_id: clientId,
          amount: value,
          period,
          description: description || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        setError(err.detail || "Error al crear deuda");
        return;
      }
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={modalStyles.overlay}
      >
        <Pressable style={modalStyles.backdrop} onPress={onClose} />
        <View style={modalStyles.sheet} testID="debt-modal">
          <View style={modalStyles.handle} />
          <Text style={modalStyles.title}>Nueva deuda</Text>
          <Text style={modalStyles.label}>Periodo (YYYY-MM)</Text>
          <TextInput
            testID="debt-period-input"
            value={period}
            onChangeText={setPeriod}
            placeholder="2026-05"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={modalStyles.input}
            autoCapitalize="none"
          />
          <Text style={modalStyles.label}>Monto</Text>
          <TextInput
            testID="debt-amount-input"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={modalStyles.bigInput}
          />
          <Text style={modalStyles.label}>Descripción (opcional)</Text>
          <TextInput
            testID="debt-desc-input"
            value={description}
            onChangeText={setDescription}
            placeholder="Mensualidad Starlink"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={modalStyles.input}
          />
          {error && <Text style={modalStyles.error}>{error}</Text>}
          <Pressable
            testID="confirm-debt-button"
            onPress={submit}
            disabled={submitting}
            style={[modalStyles.submit, submitting && { opacity: 0.6 }]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.onBrand} />
            ) : (
              <Text style={modalStyles.submitText}>Registrar deuda</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  cover: { paddingBottom: spacing.lg },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(13,14,21,0.6)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  profileBlock: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  profileName: { color: colors.onSurface, fontSize: 26, fontWeight: "700" },
  profilePhone: { color: colors.onSurfaceSecondary, fontSize: 13, marginTop: 2 },
  balanceLabel: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: spacing.lg },
  balanceValue: { fontSize: 38, fontWeight: "700", letterSpacing: -1 },
  metaLine: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: spacing.sm },
  tabs: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  tab: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brand },
  tabText: { color: colors.onSurfaceTertiary, fontSize: 12, fontWeight: "600" },
  tabTextActive: { color: colors.brand },
  list: { padding: spacing.lg, gap: spacing.sm },
  empty: { color: colors.onSurfaceTertiary, fontSize: 13, textAlign: "center", padding: spacing.xl },
  row: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSecondary,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  rowTitle: { color: colors.onSurface, fontSize: 14, fontWeight: "600", textTransform: "capitalize" },
  rowMeta: { color: colors.onSurfaceTertiary, fontSize: 11, marginTop: 2 },
  rowAmount: { color: colors.onSurface, fontSize: 16, fontWeight: "700" },
  rowSubAmount: { color: colors.onSurfaceTertiary, fontSize: 11, marginTop: 2 },
  stickyActions: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    padding: spacing.md,
    gap: spacing.sm,
  },
  primaryBtn: {
    flex: 1.4,
    backgroundColor: colors.brand,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    gap: spacing.sm,
  },
  primaryBtnText: { color: colors.onBrand, fontWeight: "700" },
  secondaryBtn: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderColor: colors.border,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  secondaryBtnText: { color: colors.brand, fontWeight: "600", fontSize: 13 },
});

const modalStyles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    backgroundColor: colors.surfaceSecondary,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderColor: colors.borderStrong,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: colors.borderStrong,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: spacing.sm,
  },
  title: { color: colors.onSurface, fontSize: 20, fontWeight: "700", marginBottom: spacing.sm },
  label: { color: colors.onSurfaceTertiary, fontSize: 11, textTransform: "uppercase", marginTop: spacing.sm },
  input: {
    backgroundColor: colors.surface,
    color: colors.onSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    fontSize: 15,
  },
  bigInput: {
    backgroundColor: colors.surface,
    color: colors.onSurface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
  },
  chipRow: { flexDirection: "row", gap: spacing.sm },
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.brandTertiary, borderColor: colors.brand },
  chipText: { color: colors.onSurfaceTertiary, fontSize: 12, textTransform: "capitalize" },
  chipTextActive: { color: colors.brand, fontWeight: "700" },
  error: { color: colors.error, fontSize: 12 },
  submit: {
    backgroundColor: colors.brand,
    paddingVertical: spacing.lg,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  submitText: { color: colors.onBrand, fontWeight: "700", fontSize: 16 },
});
