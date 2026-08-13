"use client";

import React, { useEffect, useState, useCallback } from "react";
import { GlassBadge, GlassPanel } from "./ui/glass";
import { useWebSocket } from "../lib/hooks/useWebSocket";
import { fetchDashboardMetrics } from "../lib/api";
import { formatCurrency } from "../lib/theme";

interface ThreatEvent {
  timestamp: string;
  severity: string;
  entity: string;
  description: string;
  status: string;
}

interface WsPayload {
  type: string;
  data?: {
    id: string;
    source_account_id: string;
    customer_name: string;
    amount: number;
    risk_score: number;
    status: string;
    timestamp: string;
  };
}

export default function ThreatFeed() {
  const [events, setEvents] = useState<ThreatEvent[]>([]);
  const [pulse, setPulse] = useState(false);

  const load = useCallback(async () => {
    const data = await fetchDashboardMetrics();
    setEvents(data.threat_feed || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useWebSocket<WsPayload>("/ws/threat-feed", (msg) => {
    if (msg.type === "new_transaction" && msg.data) {
      const d = msg.data;
      const severity = d.risk_score >= 0.85 ? "CRITICAL" : d.risk_score >= 0.65 ? "HIGH" : "MEDIUM";
      setEvents((prev) => [
        {
          timestamp: d.timestamp,
          severity,
          entity: d.source_account_id,
          description: `${d.customer_name}: ₹${d.amount.toLocaleString("en-IN")} — Risk ${(d.risk_score * 100).toFixed(1)}%`,
          status: d.status === "FLAGGED" ? "Active" : "Investigating",
        },
        ...prev.slice(0, 19),
      ]);
      if (severity === "CRITICAL") {
        setPulse(true);
        setTimeout(() => setPulse(false), 2000);
      }
    }
  });

  const severityVariant = (s: string) => {
    if (s === "CRITICAL") return "critical" as const;
    if (s === "HIGH") return "high" as const;
    if (s === "MEDIUM") return "medium" as const;
    return "low" as const;
  };

  return (
    <GlassPanel className={`flex flex-col h-full max-h-[420px] ${pulse ? "glow-critical" : ""}`} padding="md">
      <h3 className="font-semibold text-[var(--text-primary)] mb-1">Live Threat Stream</h3>
      <p className="text-xs text-[var(--text-secondary)] mb-3">Real-time suspicious activity feed</p>
      <div className="flex-1 overflow-y-auto space-y-2 scrollbar-thin pr-1">
        {events.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">No threats detected yet.</p>
        ) : (
          events.map((ev, i) => (
            <div
              key={`${ev.entity}-${ev.timestamp}-${i}`}
              className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-xs"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <GlassBadge variant={severityVariant(ev.severity)}>{ev.severity}</GlassBadge>
                <span className="text-[var(--text-secondary)] font-mono">{ev.entity}</span>
              </div>
              <p className="text-[var(--text-primary)]">{ev.description}</p>
            </div>
          ))
        )}
      </div>
    </GlassPanel>
  );
}

export { formatCurrency };
