import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C, F, R, S, monthName, fdate } from "@/src/theme";
import { Sheet } from "@/src/components/Sheet";

const DOW = ["L", "M", "X", "J", "V", "S", "D"];

function toISO(y: number, m: number, d: number) {
  const mm = String(m + 1).padStart(2, "0");
  const dd = String(d).padStart(2, "0");
  return `${y}-${mm}-${dd}`;
}

export function DateField({
  label = "Fecha de vencimiento",
  value,
  onChange,
  testID,
}: {
  label?: string;
  value: string | null;
  onChange: (iso: string) => void;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const init = value ? new Date(value) : new Date();
  const [view, setView] = useState({ y: init.getFullYear(), m: init.getMonth() });

  const firstDay = new Date(view.y, view.m, 1);
  // make Monday=0
  let startOffset = firstDay.getDay() - 1;
  if (startOffset < 0) startOffset = 6;
  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const selISO = value;
  const todayISO = toISO(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());

  const move = (dir: number) => {
    let m = view.m + dir;
    let y = view.y;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    setView({ y, m });
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        testID={testID}
        onPress={() => setOpen(true)}
        style={styles.trigger}
      >
        <Ionicons name="calendar-outline" size={18} color={C.onSurface3} />
        <Text style={[styles.triggerText, !value && { color: C.onSurface3 }]}>
          {value ? fdate(value) : "Seleccionar fecha"}
        </Text>
        <Ionicons name="chevron-down" size={18} color={C.onSurface3} />
      </Pressable>

      <Sheet visible={open} onClose={() => setOpen(false)} title="Vencimiento" testID="date-sheet">
        <View style={styles.calHeader}>
          <Pressable onPress={() => move(-1)} hitSlop={10} testID="cal-prev">
            <Ionicons name="chevron-back" size={22} color={C.onSurface} />
          </Pressable>
          <Text style={styles.calTitle}>
            {monthName(view.m)} {view.y}
          </Text>
          <Pressable onPress={() => move(1)} hitSlop={10} testID="cal-next">
            <Ionicons name="chevron-forward" size={22} color={C.onSurface} />
          </Pressable>
        </View>
        <View style={styles.dowRow}>
          {DOW.map((d, i) => (
            <Text key={i} style={styles.dow}>
              {d}
            </Text>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((d, i) => {
            if (d === null) return <View key={i} style={styles.cell} />;
            const iso = toISO(view.y, view.m, d);
            const selected = iso === selISO;
            const isToday = iso === todayISO;
            return (
              <Pressable
                key={i}
                testID={`cal-day-${d}`}
                style={styles.cell}
                onPress={() => {
                  onChange(iso);
                  setOpen(false);
                }}
              >
                <View style={[styles.dayInner, selected && styles.daySelected]}>
                  <Text
                    style={[
                      styles.dayText,
                      selected && styles.dayTextSel,
                      isToday && !selected && { color: C.success },
                    ]}
                  >
                    {d}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: S.xs },
  label: {
    color: C.onSurface3,
    fontFamily: F.medium,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.sm,
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: R.md,
    paddingHorizontal: S.md,
    height: 52,
  },
  triggerText: { flex: 1, color: C.onSurface, fontFamily: F.medium, fontSize: 16 },
  calHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: S.md,
  },
  calTitle: { color: C.onSurface, fontFamily: F.dSemibold, fontSize: 20 },
  dowRow: { flexDirection: "row", marginBottom: S.sm },
  dow: {
    flex: 1,
    textAlign: "center",
    color: C.onSurface3,
    fontFamily: F.semibold,
    fontSize: 12,
  },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: "center", justifyContent: "center", padding: 2 },
  dayInner: {
    width: "100%",
    height: "100%",
    borderRadius: R.md,
    alignItems: "center",
    justifyContent: "center",
  },
  daySelected: { backgroundColor: C.brand },
  dayText: { color: C.onSurface, fontFamily: F.medium, fontSize: 15 },
  dayTextSel: { color: C.onInverse, fontFamily: F.semibold },
});
