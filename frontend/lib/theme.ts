export type ThemeMode = "light" | "dark" | "system";

export const THEME_STORAGE_KEY = "fraudhive-theme";

export const riskColors = {
  critical: "var(--color-critical)",
  high: "var(--color-high)",
  medium: "var(--color-medium)",
  low: "var(--color-low)",
};

export const nodeColors: Record<string, { bg: string; border: string; text: string }> = {
  ACCOUNT: { bg: "rgba(59,130,246,0.15)", border: "rgba(59,130,246,0.45)", text: "#3b82f6" },
  DEVICE: { bg: "rgba(245,158,11,0.15)", border: "rgba(245,158,11,0.45)", text: "#f59e0b" },
  IP_ADDRESS: { bg: "rgba(16,185,129,0.15)", border: "rgba(16,185,129,0.45)", text: "#10b981" },
  MERCHANT: { bg: "rgba(239,68,68,0.15)", border: "rgba(239,68,68,0.45)", text: "#ef4444" },
  BENEFICIARY: { bg: "rgba(139,92,246,0.15)", border: "rgba(139,92,246,0.45)", text: "#8b5cf6" },
};

export function resolveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "system") {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
    return "light";
  }
  return mode;
}

export function applyTheme(mode: ThemeMode) {
  const resolved = resolveTheme(mode);
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.classList.toggle("dark", resolved === "dark");
}

export function getStoredTheme(): ThemeMode {
  if (typeof window === "undefined") return "system";
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") return stored;
  return "system";
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function riskLevel(score: number): "critical" | "high" | "medium" | "low" {
  if (score >= 0.85) return "critical";
  if (score >= 0.65) return "high";
  if (score >= 0.4) return "medium";
  return "low";
}
