"use client";

import React from "react";

type GlassProps = React.HTMLAttributes<HTMLDivElement> & {
  hover?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
};

const paddingMap = {
  none: "",
  sm: "p-3",
  md: "p-5",
  lg: "p-6",
};

function cn(...classes: (string | false | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function GlassPanel({ className, hover, padding = "md", children, ...props }: GlassProps) {
  return (
    <div
      className={cn(
        "glass-panel rounded-xl border border-[var(--border)] shadow-[var(--shadow-glass)]",
        paddingMap[padding],
        hover && "glass-panel-hover transition-all duration-200",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function GlassCard({ className, hover = true, padding = "md", children, ...props }: GlassProps) {
  return <GlassPanel className={cn("glass-card", className)} hover={hover} padding={padding} {...props}>{children}</GlassPanel>;
}

export function GlassStatCard({
  label,
  value,
  sub,
  trend,
  pulse,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: string;
  trend?: "up" | "down" | "neutral";
  pulse?: boolean;
  className?: string;
}) {
  return (
    <GlassCard className={cn(pulse && "glow-critical", className)} padding="md">
      <p className="text-xs uppercase tracking-wider text-[var(--text-secondary)] font-semibold">{label}</p>
      <p className="text-2xl font-bold font-mono text-[var(--text-primary)] mt-1">{value}</p>
      {sub && (
        <p
          className={cn(
            "text-xs mt-1",
            trend === "up" && "text-[var(--color-low)]",
            trend === "down" && "text-[var(--color-critical)]",
            !trend && "text-[var(--text-secondary)]"
          )}
        >
          {sub}
        </p>
      )}
    </GlassCard>
  );
}

export function GlassBadge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: "default" | "critical" | "high" | "medium" | "low" | "violet" | "cyan";
  className?: string;
}) {
  const variants = {
    default: "bg-[var(--surface-hover)] text-[var(--text-secondary)] border-[var(--border)]",
    critical: "bg-red-500/10 text-red-500 border-red-500/30",
    high: "bg-orange-500/10 text-orange-500 border-orange-500/30",
    medium: "bg-amber-500/10 text-amber-500 border-amber-500/30",
    low: "bg-emerald-500/10 text-emerald-500 border-emerald-500/30",
    violet: "bg-violet-500/10 text-violet-500 border-violet-500/30",
    cyan: "bg-cyan-500/10 text-cyan-500 border-cyan-500/30",
  };
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border", variants[variant], className)}>
      {children}
    </span>
  );
}

export function GlassButton({
  children,
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const sizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2 text-sm", lg: "px-6 py-3 text-base" };
  const variants = {
    primary: "bg-[var(--accent-primary)] text-white hover:opacity-90 shadow-lg shadow-[var(--accent-primary)]/20",
    secondary: "glass-surface text-[var(--text-primary)] border border-[var(--border)] hover:bg-[var(--surface-hover)]",
    ghost: "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]",
    danger: "bg-red-600/90 text-white hover:bg-red-600",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] disabled:opacity-50",
        sizes[size],
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
