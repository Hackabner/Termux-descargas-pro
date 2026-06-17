import React, { useCallback, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { api, Client } from "@/src/api";
import { C, F, R, S, money, fdate, daysUntil, STATUS } from "@/src/theme";
import { Avatar, EmptyState, Skeleton, StatusDot } from "@/src/components/common";

export default function Clients() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = useCallback(async (q = "") => {
    try {
      const list = await api.clients(q);
      setClients(list);
    } catch {
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(search);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]),
  );

  const headerHeight = insets.top + 110;

  const renderItem = ({ item }: { item: Client }) => {
    const dleft = daysUntil(item.due_date);
    const sub =
      item.status === "overdue" && dleft !== null
        ? `Venció hace ${Math.abs(dleft)} días`
        : item.status === "paid"
        ? "Al día"
        : `Vence ${fdate(item.due_date)}`;
    return (
      <Pressable
        onPress={() => router.push(`/client/${item.id}`)}
        style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
        testID={`client-row-${item.id}`}
      >
        <Avatar name={item.name} />
        <View style={{ flex: 1 }}>
          <View style={styles.rowTop}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <StatusDot status={item.status} />
          </View>
          <Text style={[styles.sub, item.status === "overdue" && { color: C.error }]} numberOfLines={1}>
            {sub}
          </Text>
        </View>
        <View style={styles.amountCol}>
          <Text
            style={[
              styles.amount,
              { color: item.balance > 0 ? C.onSurface : C.success },
            ]}
          >
            {money(item.balance, item.currency)}
          </Text>
          <Text style={[styles.amountLabel, { color: STATUS[item.status].color }]}>
            {STATUS[item.status].label}
          </Text>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <FlatList
        data={clients}
        keyExtractor={(c) => c.id}
        renderItem={renderItem}
        contentContainerStyle={{
          paddingTop: headerHeight + S.sm,
          paddingHorizontal: S.lg,
          paddingBottom: insets.bottom + 120,
          gap: S.sm,
          flexGrow: 1,
        }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: S.sm }}>
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} height={72} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon="people-outline"
              title="Sin clientes"
              subtitle="Agrega tu primer cliente Starlink con el botón +."
            />
          )
        }
      />

      {/* Sticky glass header */}
      <View style={[styles.header, { height: headerHeight, paddingTop: insets.top + S.sm }]}>
        <BlurView intensity={Platform.OS === "ios" ? 30 : 70} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.headerInner}>
          <Text style={styles.title}>Clientes</Text>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color={C.onSurface3} />
            <TextInput
              value={search}
              onChangeText={(t) => {
                setSearch(t);
                load(t);
              }}
              placeholder="Buscar por nombre"
              placeholderTextColor={C.onSurface3}
              style={styles.searchInput}
              testID="client-search-input"
            />
            {search.length > 0 && (
              <Pressable
                onPress={() => {
                  setSearch("");
                  load("");
                }}
                hitSlop={8}
              >
                <Ionicons name="close-circle" size={18} color={C.onSurface3} />
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {/* Floating add */}
      <Pressable
        onPress={() => {
          if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push("/client/form");
        }}
        style={({ pressed }) => [
          styles.fab,
          { bottom: insets.bottom + 84 },
          pressed && { transform: [{ scale: 0.95 }] },
        ]}
        testID="add-client-fab"
      >
        <Ionicons name="add" size={28} color={C.onInverse} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.surface },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  headerInner: { paddingHorizontal: S.lg, paddingBottom: S.md, gap: S.sm },
  title: { color: C.onSurface, fontFamily: F.dBold, fontSize: 30, letterSpacing: 0.3 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.sm,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: S.md,
    height: 44,
  },
  searchInput: { flex: 1, color: C.onSurface, fontFamily: F.medium, fontSize: 15, height: "100%" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.md,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    padding: S.md,
  },
  rowTop: { flexDirection: "row", alignItems: "center", gap: S.sm },
  name: { color: C.onSurface, fontFamily: F.semibold, fontSize: 16, flexShrink: 1 },
  sub: { color: C.onSurface3, fontFamily: F.regular, fontSize: 13, marginTop: 1 },
  amountCol: { alignItems: "flex-end" },
  amount: { fontFamily: F.dBold, fontSize: 22 },
  amountLabel: { fontFamily: F.semibold, fontSize: 10, letterSpacing: 0.5, textTransform: "uppercase" },
  fab: {
    position: "absolute",
    right: S.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.brand,
    alignItems: "center",
    justifyContent: "center",
    ...Platform.select({
      ios: { shadowColor: "#fff", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
      android: { elevation: 6 },
      default: {},
    }),
  },
});
