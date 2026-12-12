export const colors = {
  primary: "#0E7C66",
  primaryDark: "#095C4B",
  primarySoft: "#E3F4EF",
  accent: "#F59E0B",
  danger: "#DC2626",
  dangerSoft: "#FDECEC",
  warning: "#B45309",
  warningSoft: "#FEF3C7",
  info: "#2563EB",
  infoSoft: "#E0EAFF",
  text: "#0F172A",
  textMuted: "#64748B",
  border: "#E2E8F0",
  background: "#F4F7FB",
  surface: "#FFFFFF",
  white: "#FFFFFF",
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

export const shadow = {
  shadowColor: "#0F172A",
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
} as const;
