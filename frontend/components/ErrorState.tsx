"use client";

import React from "react";
import { AlertTriangle, RefreshCw, WifiOff, Database, Loader2, type LucideIcon } from "lucide-react";
import { GlassButton, GlassPanel } from "./ui/glass";

type ErrorStateVariant = "offline" | "empty" | "error" | "loading" | "ws-disconnect";

export function ErrorState({
  variant,
  title,
  message,
  onRetry,
}: {
  variant: ErrorStateVariant;
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  const defaults: Record<ErrorStateVariant, { icon: LucideIcon; title: string; message: string }> = {
    offline: {
      icon: WifiOff,
      title: "Backend Offline",
      message: "Unable to connect to FRAUDHIVE intelligence services. Ensure the API server is running on port 8000.",
    },
    empty: {
      icon: Database,
      title: "No Data Available",
      message: "There is no data to display yet. Run an investigation or seed the database.",
    },
    error: {
      icon: AlertTriangle,
      title: "Something Went Wrong",
      message: "An unexpected error occurred while loading data.",
    },
    loading: {
      icon: Loader2,
      title: "Loading",
      message: "Fetching intelligence data...",
    },
    "ws-disconnect": {
      icon: WifiOff,
      title: "Live Feed Disconnected",
      message: "WebSocket connection lost. Real-time updates paused.",
    },
  };

  const cfg = defaults[variant];
  const Icon = cfg.icon;
  const displayTitle = title || cfg.title;
  const displayMessage = message || cfg.message;

  return (
    <GlassPanel padding="lg" className="flex flex-col items-center justify-center text-center min-h-[200px]">
      <Icon
        size={36}
        className={`mb-3 ${variant === "loading" ? "animate-spin text-[var(--accent-primary)]" : "text-[var(--text-secondary)]"}`}
      />
      <h3 className="font-semibold text-[var(--text-primary)] mb-1">{displayTitle}</h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-md mb-4">{displayMessage}</p>
      {onRetry && variant !== "loading" && (
        <GlassButton variant="secondary" onClick={onRetry}>
          <RefreshCw size={14} /> Reconnect
        </GlassButton>
      )}
    </GlassPanel>
  );
}

export function useApiHealth() {
  const [online, setOnline] = React.useState<boolean | null>(null);

  const check = React.useCallback(async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/health`);
      setOnline(res.ok);
    } catch {
      setOnline(false);
    }
  }, []);

  React.useEffect(() => {
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, [check]);

  return { online, check };
}
