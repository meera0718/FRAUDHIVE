"use client";

import React, { useEffect, useState } from "react";
import { Database, Cpu, Wifi, WifiOff, type LucideIcon } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import { API_BASE_URL } from "../lib/api";

export default function TopStatusBar() {
  const [dbHealthy, setDbHealthy] = useState<boolean | null>(null);
  const [aiProvider, setAiProvider] = useState("Checking...");
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  useEffect(() => {
    const check = () => {
      fetch(`${API_BASE_URL}/api/health`)
        .then((res) => res.json())
        .then((data) => {
          setBackendOnline(true);
          setDbHealthy(true);
          setAiProvider(data.database === "sqlite" ? "Local Fallback" : "Gemini Active");
        })
        .catch(() => {
          setBackendOnline(false);
          setDbHealthy(false);
          setAiProvider("Offline");
        });
    };
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-4 px-4 py-2.5 border-b border-[var(--border)] glass-surface backdrop-blur-xl">
      <div className="flex items-center gap-4 text-xs">
        <span className="hidden md:inline text-[var(--text-secondary)] font-medium tracking-wide uppercase">
          FraudHive SOC
        </span>
        <div className="flex items-center gap-3">
          <StatusPill
            icon={backendOnline ? Wifi : WifiOff}
            label="Backend"
            value={backendOnline === null ? "..." : backendOnline ? "ONLINE" : "OFFLINE"}
            ok={backendOnline === true}
          />
          <StatusPill
            icon={Database}
            label="Database"
            value={dbHealthy === null ? "..." : dbHealthy ? "CONNECTED" : "ERR"}
            ok={dbHealthy === true}
          />
          <StatusPill icon={Cpu} label="AI Engine" value={aiProvider} ok={backendOnline === true} />
        </div>
      </div>
      <ThemeToggle />
    </header>
  );
}

function StatusPill({
  icon: Icon,
  label,
  value,
  ok,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon size={12} className="text-[var(--text-secondary)]" />
      <span className="text-[var(--text-secondary)] hidden sm:inline">{label}</span>
      <span
        className={`font-mono px-1.5 py-0.5 rounded text-[10px] ${
          ok ? "text-emerald-500 bg-emerald-500/10" : "text-rose-500 bg-rose-500/10"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
