import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";

import { authFetch } from "../../src/auth/AuthContext";
import { colors, spacing, radius, fmtCurrency, fmtDate } from "../../src/theme";

type Payment = {
  payment_id: string;
  client_id: string;
  client_name?: string;
  amount: number;
  method: string;
  note?: string;
  created_at: string;
};

export default function PaymentsScreen() {
  const [items, setItems] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await authFetch("/api/payments");
      if (res.ok) setItems(await res.json());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const total = items.reduce((s, p) => s + p.amount, 0);

  return (
    <View style={styles.root} testID="payments-screen">
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={styles.headerBar}>
          <View>
            <Text style={styles.headerTitle}>Pagos</Text>
            <Text style={styles.headerSubtitle}>Historial completo</Text>
          </View>
          <View style={styles.totalBadge}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>{fmtCurrency(total)}</Text>
          </View>
        </View>
      </SafeAreaView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.payment_id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              tintColor={colors.brand}
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty} testID="payments-empty">
              <View style={styles.emptyIcon}>
                <Ionicons name="cash-outline" size={28} color={colors.brand} />
              </View>
              <Text style={styles.emptyTitle}>Sin pagos registrados</Text>
              <Text style={styles.emptyDesc}>
                Los pagos que registres aparecerán aquí.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.row} testID={`payment-row-${item.payment_id}`}>
              <View style={styles.rowIcon}>
                <Ionicons name="arrow-down" size={18} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowName}>{item.client_name || "—"}</Text>
                <Text style={styles.rowMeta}>
                  {fmtDate(item.created_at)} · {item.method}
                  {item.note ? ` · ${item.note}` : ""}
                </Text>
              </View>
              <Text style={styles.rowAmount}>{fmtCurrency(item.amount)}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  headerBar: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  headerSubtitle: { color: colors.onSurfaceTertiary, fontSize: 13, marginTop: 2 },
  totalBadge: {
    backgroundColor: colors.brandTertiary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.brand,
    alignItems: "flex-end",
  },
  totalLabel: { color: colors.brand, fontSize: 10, fontWeight: "700" },
  totalValue: { color: colors.brand, fontSize: 14, fontWeight: "700" },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.success,
  },
  rowName: { color: colors.onSurface, fontSize: 14, fontWeight: "600" },
  rowMeta: { color: colors.onSurfaceTertiary, fontSize: 11, marginTop: 2 },
  rowAmount: { color: colors.success, fontSize: 16, fontWeight: "700" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", padding: spacing.xxxl, gap: spacing.md },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.brandTertiary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.brand,
  },
  emptyTitle: { color: colors.onSurface, fontSize: 16, fontWeight: "600", marginTop: spacing.md },
  emptyDesc: { color: colors.onSurfaceTertiary, fontSize: 13, textAlign: "center" },
});
