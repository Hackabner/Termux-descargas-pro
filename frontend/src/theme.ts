// Design tokens — "Dark-First Utility" Starlink-inspired telemetry aesthetic.
// Strictly monochrome (blacks/greys/white) + semantic success/error. NO blues/purples.

export const C = {
  surface: "#050505",
  onSurface: "#FFFFFF",
  surface2: "#151515",
  onSurface2: "#EBEBEB",
  surface3: "#262626",
  onSurface3: "#A3A3A3",
  inverse: "#FFFFFF",
  onInverse: "#000000",
  brand: "#FFFFFF",
  brand2: "#1F1F1F",
  success: "#34C759",
  warning: "#FF9F0A",
  error: "#FF453A",
  border: "#262626",
  borderStrong: "#404040",
  divider: "#1A1A1A",
  whatsapp: "#25D366",
};

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };

export const R = { sm: 4, md: 8, lg: 16, pill: 999 };

export const F = {
  // Display (condensed) — oversized telemetry numbers / titles
  dRegular: "BarlowCondensed-Regular",
  dMedium: "BarlowCondensed-Medium",
  dSemibold: "BarlowCondensed-SemiBold",
  dBold: "BarlowCondensed-Bold",
  // Body (utility text)
  regular: "Barlow-Regular",
  medium: "Barlow-Medium",
  semibold: "Barlow-SemiBold",
};

const MES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MES_FULL = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export function money(amount: number | string, currency = "$"): string {
  const n = Number(amount || 0);
  const neg = n < 0;
  const s = Math.abs(n).toFixed(2);
  const [int, dec] = s.split(".");
  const withSep = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${neg ? "-" : ""}${currency}${withSep}.${dec}`;
}

export function fdate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MES[d.getMonth()]} ${d.getFullYear()}`;
}

export function monthName(m: number): string {
  return MES_FULL[m] || "";
}

export function daysUntil(iso?: string | null): number | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const now = new Date();
  const a = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / 86400000);
}

export const STATUS = {
  paid: { label: "Al día", color: C.success },
  pending: { label: "Pendiente", color: C.warning },
  overdue: { label: "Vencido", color: C.error },
} as const;

export type ClientStatus = keyof typeof STATUS;
