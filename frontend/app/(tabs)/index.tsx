import React, { useCallback, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { api } from "@/src/api";
import { useAuth } from "@/src/context/AuthContext";
import { C, F, R, S, money, fdate, daysUntil } from "@/src/theme";
import { Avatar, EmptyState, Skeleton, StatusDot } from "@/src/components/common";

export default function Dashboard() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.dashboard();
      setData(d);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const cur = data?.currency || "$";
  const firstName = (user?.name || "Admin").split(" ")[0];

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + S.md, paddingBottom: insets.bottom + 110 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={C.onSurface}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.hello}>Hola, {firstName}</Text>
            <Text style={styles.headerSub}>Centro de control de cobros</Text>
          </View>
          <Pressable onPress={logout} style={styles.iconBtn} testID="logout-button">
            <Ionicons name="log-out-outline" size={20} color={C.onSurface} />
          </Pressable>
        </View>

        {loading ? (
          <>
            <Skeleton height={130} style={{ marginTop: S.lg }} />
            <Skeleton height={130} />
            <Skeleton height={80} />
          </>
        ) : (
          <>
            {/* Telemetry cards */}
            <View style={styles.metricRow}>
              <View style={[styles.metricCard, { flex: 1.4 }]} testID="metric-expected">
                <View style={styles.metricTop}>
                  <Ionicons name="trending-up" size={16} color={C.onSurface3} />
                  <Text style={styles.metricLabel}>Por cobrar</Text>
                </View>
                <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
                  {money(data?.total_expected || 0, cur)}
                </Text>
                <Text style={styles.metricFoot}>{data?.client_count || 0} clientes</Text>
              </View>
              <View style={[styles.metricCard, styles.metricDanger, { flex: 1 }]} testID="metric-overdue">
                <View style={styles.metricTop}>
                  <Ionicons name="alert-circle" size={16} color={C.error} />
                  <Text style={[styles.metricLabel, { color: C.error }]}>Vencido</Text>
                </View>
                <Text style={[styles.metricValue, { color: C.error }]} numberOfLines={1} adjustsFontSizeToFit>
                  {money(data?.total_overdue || 0, cur)}
                </Text>
                <Text style={styles.metricFoot}>{data?.overdue_count || 0} en mora</Text>
              </View>
            </View>

            {/* Critical clients */}
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Críticos</Text>
              <View style={styles.countPill}>
                <Text style={styles.countPillText}>{data?.overdue_count || 0}</Text>
              </View>
            </View>
            {data?.critical_clients?.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: S.md, paddingRight: S.lg }}
              >
                {data.critical_clients.map((c: any) => {
                  const dleft = daysUntil(c.due_date);
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => router.push(`/client/${c.id}`)}
                      style={styles.critCard}
                      testID={`critical-${c.id}`}
                    >
                      <View style={styles.critTop}>
                        <Avatar name={c.name} size={36} />
                        <StatusDot status="overdue" size={10} />
                      </View>
                      <Text style={styles.critName} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <Text style={styles.critAmount}>{money(c.balance, c.currency)}</Text>
                      <Text style={styles.critDue}>
                        {dleft !== null ? `${Math.abs(dleft)} días de atraso` : fdate(c.due_date)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.okBox} testID="all-optimal">
                <Ionicons name="checkmark-circle" size={20} color={C.success} />
                <Text style={styles.okText}>Todo en orden. Sin deudas vencidas.</Text>
              </View>
            )}

            {/* Recent payments */}
            <View style={[styles.sectionHead, { marginTop: S.xl }]}>
              <Text style={styles.sectionTitle}>Pagos recientes</Text>
            </View>
            {data?.recent_payments?.length ? (
              <View style={{ gap: S.sm }}>
                {data.recent_payments.map((p: any) => (
                  <View key={p.id} style={styles.payRow} testID={`payment-${p.id}`}>
                    <View style={styles.payIcon}>
                      <Ionicons name="arrow-down" size={16} color={C.success} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.payName} numberOfLines={1}>
                        {p.client_name}
                      </Text>
                      <Text style={styles.payDate}>{fdate(p.date)}</Text>
                    </View>
                    <Text style={styles.payAmount}>+{money(p.amount, cur)}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <EmptyState icon="receipt-outline" title="Sin pagos aún" subtitle="Los pagos que registres aparecerán aquí." />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.surface },
  scroll: { paddingHorizontal: S.lg, gap: S.sm },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  hello: { color: C.onSurface, fontFamily: F.dBold, fontSize: 30, letterSpacing: 0.3 },
  headerSub: { color: C.onSurface3, fontFamily: F.regular, fontSize: 13 },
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
  metricRow: { flexDirection: "row", gap: S.md, marginTop: S.lg },
  metricCard: {
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.lg,
    padding: S.lg,
    gap: S.xs,
  },
  metricDanger: { borderColor: C.error + "44", backgroundColor: "#1a0d0c" },
  metricTop: { flexDirection: "row", alignItems: "center", gap: S.xs },
  metricLabel: {
    color: C.onSurface3,
    fontFamily: F.semibold,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  metricValue: { color: C.onSurface, fontFamily: F.dBold, fontSize: 34, letterSpacing: 0.5 },
  metricFoot: { color: C.onSurface3, fontFamily: F.medium, fontSize: 12 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.sm,
    marginTop: S.xl,
    marginBottom: S.md,
  },
  sectionTitle: { color: C.onSurface, fontFamily: F.dSemibold, fontSize: 22, letterSpacing: 0.3 },
  countPill: {
    backgroundColor: C.surface3,
    paddingHorizontal: S.sm,
    height: 22,
    borderRadius: R.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  countPillText: { color: C.onSurface, fontFamily: F.semibold, fontSize: 12 },
  critCard: {
    width: 150,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.lg,
    padding: S.md,
    gap: 2,
  },
  critTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: S.sm },
  critName: { color: C.onSurface, fontFamily: F.semibold, fontSize: 14 },
  critAmount: { color: C.error, fontFamily: F.dBold, fontSize: 24 },
  critDue: { color: C.onSurface3, fontFamily: F.medium, fontSize: 12 },
  okBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.sm,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.lg,
    padding: S.lg,
  },
  okText: { color: C.onSurface2, fontFamily: F.medium, fontSize: 14 },
  payRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.md,
    backgroundColor: C.surface2,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    padding: S.md,
  },
  payIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.success + "1f",
    alignItems: "center",
    justifyContent: "center",
  },
  payName: { color: C.onSurface, fontFamily: F.semibold, fontSize: 15 },
  payDate: { color: C.onSurface3, fontFamily: F.regular, fontSize: 12 },
  payAmount: { color: C.success, fontFamily: F.dSemibold, fontSize: 20 },
});
