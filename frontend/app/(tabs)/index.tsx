import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
  ActivityIndicator,
  ImageBackground,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import { authFetch } from "../../src/auth/AuthContext";
import { colors, spacing, radius, fmtCurrency, fmtDate } from "../../src/theme";

type DashboardData = {
  total_outstanding: number;
  collected_this_month: number;
  clients_with_debt: number;
  total_clients: number;
  upcoming: { client_id: string; name: string; balance: number; due_date: string; days_until_due: number }[];
  overdue: { client_id: string; name: string; balance: number; due_date: string; days_until_due: number }[];
};

const HERO =
  "https://images.unsplash.com/photo-1644088379091-d574269d422f?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1OTV8MHwxfHNlYXJjaHwxfHxhYnN0cmFjdCUyMGNvbm5lY3RlZCUyMG5ldHdvcmslMjBub2RlcyUyMGRhcmslMjBjeWFuJTIwYmFja2dyb3VuZHxlbnwwfHx8fDE3ODE2OTkwNDN8MA&ixlib=rb-4.1.0&q=85";

export default function Dashboard() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await authFetch("/api/dashboard");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as DashboardData;
      setData(json);
    } catch (e: any) {
      setError(e.message || "Error");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={styles.root} testID="dashboard-screen">
      <SafeAreaView edges={["top"]} style={{ backgroundColor: colors.surface }}>
        <View style={styles.headerBar}>
          <View>
            <Text style={styles.headerTitle}>Starlink Pay</Text>
            <Text style={styles.headerSubtitle}>Resumen general</Text>
          </View>
        </View>
      </SafeAreaView>
      <ScrollView
        contentContainerStyle={styles.container}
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
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={colors.brand} />
          </View>
        ) : error ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={load} style={styles.retryBtn} testID="retry-button">
              <Text style={styles.retryText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <ImageBackground
              source={{ uri: HERO }}
              imageStyle={{ borderRadius: radius.lg }}
              style={styles.heroCard}
            >
              <LinearGradient
                colors={["rgba(13,14,21,0.4)", "rgba(13,14,21,0.95)"]}
                style={[StyleSheet.absoluteFill, { borderRadius: radius.lg }]}
              />
              <Text style={styles.heroLabel}>Deuda pendiente total</Text>
              <Text style={styles.heroAmount} testID="dashboard-outstanding">
                {fmtCurrency(data?.total_outstanding ?? 0)}
              </Text>
              <Text style={styles.heroSub}>
                {data?.clients_with_debt ?? 0} clientes con saldo de {data?.total_clients ?? 0} totales
              </Text>
            </ImageBackground>

            <View style={styles.grid}>
              <StatCard
                label="Cobrado este mes"
                value={fmtCurrency(data?.collected_this_month ?? 0)}
                color={colors.success}
                icon="trending-up"
                testID="stat-collected"
              />
              <StatCard
                label="Por vencer"
                value={String(data?.upcoming.length ?? 0)}
                color={colors.warning}
                icon="time-outline"
                testID="stat-upcoming"
              />
            </View>

            {data && data.overdue.length > 0 && (
              <Section title="Vencidos" testID="overdue-section">
                {data.overdue.map((it) => (
                  <DueRow
                    key={it.client_id}
                    name={it.name}
                    amount={it.balance}
                    date={it.due_date}
                    daysText={`${Math.abs(it.days_until_due)} días vencidos`}
                    statusColor={colors.error}
                    onPress={() => router.push(`/client/${it.client_id}`)}
                  />
                ))}
              </Section>
            )}

            <Section title="Próximos a vencer" testID="upcoming-section">
              {data && data.upcoming.length > 0 ? (
                data.upcoming.map((it) => (
                  <DueRow
                    key={it.client_id}
                    name={it.name}
                    amount={it.balance}
                    date={it.due_date}
                    daysText={
                      it.days_until_due === 0
                        ? "Vence hoy"
                        : `En ${it.days_until_due} días`
                    }
                    statusColor={it.days_until_due <= 3 ? colors.warning : colors.brand}
                    onPress={() => router.push(`/client/${it.client_id}`)}
                  />
                ))
              ) : (
                <Text style={styles.emptyText}>No hay vencimientos en los próximos 7 días.</Text>
              )}
            </Section>

            <View style={{ height: spacing.xxxl }} />
          </>
        )}
      </ScrollView>

      <Pressable
        testID="fab-new-client"
        onPress={() => router.push("/client/new")}
        style={styles.fab}
      >
        <Ionicons name="add" size={26} color={colors.onBrand} />
      </Pressable>
    </View>
  );
}

function StatCard({
  label,
  value,
  color,
  icon,
  testID,
}: {
  label: string;
  value: string;
  color: string;
  icon: any;
  testID?: string;
}) {
  return (
    <View style={styles.statCard} testID={testID}>
      <View style={[styles.statIcon, { borderColor: color }]}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function Section({ title, children, testID }: { title: string; children: React.ReactNode; testID?: string }) {
  return (
    <View style={styles.section} testID={testID}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function DueRow({
  name,
  amount,
  date,
  daysText,
  statusColor,
  onPress,
}: {
  name: string;
  amount: number;
  date: string;
  daysText: string;
  statusColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.dueRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.dueName}>{name}</Text>
        <Text style={styles.dueDate}>
          {fmtDate(date)} · <Text style={{ color: statusColor }}>{daysText}</Text>
        </Text>
      </View>
      <Text style={styles.dueAmount}>{fmtCurrency(amount)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  headerBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: { color: colors.onSurface, fontSize: 22, fontWeight: "700" },
  headerSubtitle: { color: colors.onSurfaceTertiary, fontSize: 13, marginTop: 2 },
  container: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 80 },
  heroCard: {
    borderRadius: radius.lg,
    overflow: "hidden",
    padding: spacing.xl,
    minHeight: 170,
    justifyContent: "flex-end",
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroLabel: { color: colors.onSurfaceSecondary, fontSize: 13, marginBottom: spacing.xs },
  heroAmount: {
    color: colors.onSurface,
    fontSize: 40,
    fontWeight: "700",
    letterSpacing: -1,
  },
  heroSub: { color: colors.onSurfaceTertiary, fontSize: 13, marginTop: spacing.xs },
  grid: { flexDirection: "row", gap: spacing.md },
  statCard: {
    flex: 1,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  statLabel: { color: colors.onSurfaceTertiary, fontSize: 12 },
  statValue: { color: colors.onSurface, fontSize: 20, fontWeight: "700" },
  section: { gap: spacing.sm },
  sectionTitle: {
    color: colors.onSurfaceSecondary,
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  dueRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceSecondary,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  dueName: { color: colors.onSurface, fontSize: 15, fontWeight: "600" },
  dueDate: { color: colors.onSurfaceTertiary, fontSize: 12, marginTop: 2 },
  dueAmount: { color: colors.onSurface, fontSize: 17, fontWeight: "700" },
  emptyText: { color: colors.onSurfaceTertiary, fontSize: 13, padding: spacing.lg, textAlign: "center" },
  center: { alignItems: "center", justifyContent: "center", padding: spacing.xxxl, gap: spacing.md },
  errorText: { color: colors.error, fontSize: 14 },
  retryBtn: {
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
  },
  retryText: { color: colors.onBrand, fontWeight: "700" },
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
    shadowColor: colors.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
});
