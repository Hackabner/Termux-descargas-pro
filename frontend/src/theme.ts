export const colors = {
  surface: '#0D0E15',
  onSurface: '#F3F4F6',
  surfaceSecondary: '#1A1D27',
  onSurfaceSecondary: '#D1D5DB',
  surfaceTertiary: '#262A38',
  onSurfaceTertiary: '#9CA3AF',
  brand: '#00E5FF',
  brandSecondary: '#00B2FF',
  brandTertiary: '#003D4D',
  onBrand: '#000000',
  success: '#00E676',
  warning: '#FFEA00',
  error: '#FF1744',
  info: '#2979FF',
  border: '#262A38',
  borderStrong: '#3A4156',
  divider: '#1F2330',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
};

export const radius = {
  sm: 6,
  md: 12,
  lg: 20,
  pill: 999,
};

export const fonts = {
  display: undefined as string | undefined, // system default; styled via weight
  text: undefined as string | undefined,
};

export function fmtCurrency(n: number): string {
  if (n == null || isNaN(n)) return '$0.00';
  return `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return iso;
  }
}
