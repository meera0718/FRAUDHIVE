"use client";

import React from "react";
import { Sun, Moon, Monitor, type LucideIcon } from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { ThemeMode } from "../lib/theme";

const modes: { id: ThemeMode; label: string; icon: LucideIcon }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "system", label: "System", icon: Monitor },
  { id: "dark", label: "Dark", icon: Moon },
];

export default function ThemeToggle() {
  const { mode, setMode } = useTheme();

  return (
    <div
      className="inline-flex items-center gap-0.5 p-1 rounded-lg glass-surface border border-[var(--border)]"
      role="group"
      aria-label="Theme selection"
    >
      {modes.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setMode(id)}
          aria-label={label}
          aria-pressed={mode === id}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
            mode === id
              ? "bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] shadow-sm"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
          }`}
        >
          <Icon size={14} />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
}
