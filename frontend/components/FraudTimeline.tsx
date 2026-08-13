"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { motion } from "framer-motion";
import { GlassButton, GlassPanel, GlassBadge } from "./ui/glass";

export interface TimelineEvent {
  id: string;
  timestamp: string;
  category: string;
  title: string;
  description: string;
  entities: string[];
  severity: string;
  agent_name?: string;
  amount?: number;
  risk_score?: number;
  status?: string;
}

interface FraudTimelineProps {
  events: TimelineEvent[];
  activeIndex: number;
  onIndexChange: (index: number) => void;
  onEntityFocus?: (entities: string[]) => void;
  autoPlay?: boolean;
}

export default function FraudTimeline({
  events,
  activeIndex,
  onIndexChange,
  onEntityFocus,
  autoPlay = false,
}: FraudTimelineProps) {
  const [playing, setPlaying] = useState(autoPlay);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const active = events[activeIndex] || null;

  useEffect(() => {
    if (active?.entities?.length) {
      onEntityFocus?.(active.entities);
    }
  }, [activeIndex, active, onEntityFocus]);

  useEffect(() => {
    if (!playing || events.length === 0) return;
    timerRef.current = setInterval(() => {
      onIndexChange(Math.min(activeIndex + 1, events.length - 1));
    }, 2000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing, events.length, activeIndex, onIndexChange]);

  const goTo = useCallback(
    (idx: number) => {
      if (events.length === 0) return;
      const clamped = Math.max(0, Math.min(events.length - 1, idx));
      onIndexChange(clamped);
    },
    [events.length, onIndexChange]
  );

  if (events.length === 0) {
    return (
      <GlassPanel padding="md">
        <p className="text-sm text-[var(--text-secondary)]">No timeline events available for this investigation.</p>
      </GlassPanel>
    );
  }

  const severityVariant = (s: string) => {
    if (s === "critical") return "critical" as const;
    if (s === "high") return "high" as const;
    if (s === "medium") return "medium" as const;
    return "low" as const;
  };

  return (
    <GlassPanel padding="md" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[var(--text-primary)]">Forensic Timeline</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Event {activeIndex + 1} of {events.length}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <GlassButton variant="ghost" size="sm" onClick={() => goTo(0)} aria-label="Reset timeline">
            <RotateCcw size={14} />
          </GlassButton>
          <GlassButton variant="ghost" size="sm" onClick={() => goTo(activeIndex - 1)} disabled={activeIndex === 0} aria-label="Previous event">
            <SkipBack size={14} />
          </GlassButton>
          <GlassButton variant="secondary" size="sm" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? "Pause" : "Play"}
          </GlassButton>
          <GlassButton variant="ghost" size="sm" onClick={() => goTo(activeIndex + 1)} disabled={activeIndex >= events.length - 1} aria-label="Next event">
            <SkipForward size={14} />
          </GlassButton>
        </div>
      </div>

      {/* Scrubber */}
      <div className="relative">
        <input
          type="range"
          min={0}
          max={Math.max(0, events.length - 1)}
          value={activeIndex}
          onChange={(e) => {
            setPlaying(false);
            goTo(parseInt(e.target.value, 10));
          }}
          className="w-full accent-[var(--accent-primary)] h-1.5 cursor-pointer"
          aria-label="Timeline scrubber"
        />
        <div className="flex justify-between text-[10px] text-[var(--text-secondary)] font-mono mt-1">
          <span>{events[0] ? new Date(events[0].timestamp).toLocaleDateString() : ""}</span>
          <span>{events[events.length - 1] ? new Date(events[events.length - 1].timestamp).toLocaleDateString() : ""}</span>
        </div>
      </div>

      {/* Active event detail */}
      {active && (
        <motion.div
          key={active.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="p-4 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/5"
        >
          <div className="flex items-center gap-2 mb-2">
            <GlassBadge variant={severityVariant(active.severity)}>{active.category.toUpperCase()}</GlassBadge>
            <span className="text-[10px] font-mono text-[var(--text-secondary)]">
              {new Date(active.timestamp).toLocaleString()}
            </span>
          </div>
          <h4 className="font-semibold text-[var(--text-primary)]">{active.title}</h4>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{active.description}</p>
          {active.entities.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {active.entities.slice(0, 8).map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => onEntityFocus?.([e])}
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] transition-colors"
                >
                  {e}
                </button>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Event list (compact) */}
      <div className="max-h-48 overflow-y-auto space-y-1 scrollbar-thin">
        {events.map((ev, i) => (
          <button
            key={ev.id}
            type="button"
            onClick={() => {
              setPlaying(false);
              goTo(i);
            }}
            className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
              i === activeIndex
                ? "bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/30"
                : "hover:bg-[var(--surface-hover)] border border-transparent"
            }`}
          >
            <span className="font-mono text-[var(--text-secondary)] mr-2">
              {new Date(ev.timestamp).toLocaleTimeString()}
            </span>
            <span className="text-[var(--text-primary)]">{ev.title}</span>
          </button>
        ))}
      </div>
    </GlassPanel>
  );
}
