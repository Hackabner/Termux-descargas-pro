import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Pressable,
  TextInput,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";

import { authFetch } from "../../src/auth/AuthContext";
import { colors, spacing, radius, fmtCurrency } from "../../src/theme";

type Client = {
  client_id: string;
  name: string;
  phone: string;
  monthly_fee: number;
  due_day: number;
  balance: number;
  next_due_date: string;
};

export default function ClientsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try {
      const q = search ? `?search=${encodeURIComponent(search)}` : "";
      const res = await authFetch(`/api/clients${q}`);
      if (res.ok) setItems(await res.json());
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [search, load]);

  return (
    <View style={styles.root} testID="clients-screen">
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={styles.headerBar}>
          <Text style={styles.headerTitle}>Clientes</Text>
          <Text style={styles.headerCount}>{items.length}</Text>
        </View>
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={16} color={colors.onSurfaceTertiary} />
          <TextInput
            testID="clients-search-input"
            placeholder="Buscar por nombre o teléfono"
            placeholderTextColor={colors.onSurfaceTertiary}
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </SafeAreaView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.brand} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(it) => it.client_id}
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
            <View style={styles.empty} testID="clients-empty">
              <View style={styles.emptyIcon}>
                <Ionicons name="people-outline" size={28} color={colors.brand} />
              </View>
              <Text style={styles.emptyTitle}>No tienes clientes registrados</Text>
              <Text style={styles.emptyDesc}>
                Comienza añadiendo tu primer cliente Starlink.
              </Text>
              <Pressable
                testID="empty-add-client"
                onPress={() => router.push("/client/new")}
                style={styles.primaryBtn}
              >
                <Ionicons name="add" size={18} color={colors.onBrand} />
                <Text style={styles.primaryBtnText}>Añadir cliente</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              testID={`client-row-${item.client_id}`}
              onPress={() => router.push(`/client/${item.client_id}`)}
              style={styles.card}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.cardName}>{item.name}</Text>
                <Text style={styles.cardPhone}>
                  {item.phone} · Día {item.due_day}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text
                  style={[
                    styles.cardAmount,
                    { color: item.balance > 0 ? colors.error : colors.success },
                  ]}
                >
                  {fmtCurrency(item.balance)}
                </Text>
                <Text style={styles.cardStatus}>
                  {item.balance > 0 ? "Deuda" : "Al día"}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}

      <Pressable
        testID="fab-add-client"
        onPress={() => router.push("/client/new")}
        style={styles.fab}
      >
        <Ionicons name="add" size={26} color={colors.onBrand} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  headerBar: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  headerCount: {
    color: colors.onSurfaceTertiary,
    fontSize: 13,
    fontWeight: "600",
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    color: colors.onSurface,
    paddingVertical: spacing.md,
    fontSize: 14,
  },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 100 },
  card: {
    flexDirection: "row",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  cardName: { color: colors.onSurface, fontSize: 15, fontWeight: "600" },
  cardPhone: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: 2 },
  cardAmount: { fontSize: 16, fontWeight: "700" },
  cardStatus: { color: colors.onSurfaceTertiary, fontSize: 11, marginTop: 2 },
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
  primaryBtn: {
    flexDirection: "row",
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  primaryBtnText: { color: colors.onBrand, fontWeight: "700" },
  fab: {
    position: "absolute",
    right: spacing.lg,
    bottom: 80,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.brand,
    alignItems: "center",
    justifyContent: "center",
    elevation: 6,
  },
});
