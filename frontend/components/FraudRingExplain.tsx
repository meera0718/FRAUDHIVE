"use client";

import React from "react";
import { GlassBadge, GlassPanel } from "./ui/glass";
import { formatCurrency } from "../lib/theme";
import { CheckCircle2, AlertTriangle } from "lucide-react";

interface StructuredEvidence {
  type: string;
  severity: string;
  explanation: string;
  entities: string[];
}

interface ExplainData {
  id: string;
  name: string;
  risk_score: number;
  potential_exposure: number;
  accounts_count: number;
  shared_devices: number;
  shared_ips: number;
  merchants_count?: number;
  transactions_count: number;
  why_flagged: string[];
  detected_pattern: string;
  confidence: number;
  structured_evidence?: StructuredEvidence[];
  recommended_actions: {
    id: string;
    action: string;
    entity_id: string;
    confidence: number;
    status: string;
    reason: string;
  }[];
}

export default function FraudRingExplain({
  data,
  onEvidenceClick,
  activeEntities = [],
}: {
  data: ExplainData | null;
  onEvidenceClick?: (entities: string[]) => void;
  activeEntities?: string[];
}) {
  if (!data) {
    return (
      <GlassPanel padding="md">
        <p className="text-sm text-[var(--text-secondary)]">Select a fraud ring to view explainability analysis.</p>
      </GlassPanel>
    );
  }

  const barWidth = Math.min(100, data.confidence);
  const severityVariant = (s: string) => {
    if (s === "CRITICAL") return "critical" as const;
    if (s === "HIGH") return "high" as const;
    if (s === "MEDIUM") return "medium" as const;
    return "low" as const;
  };

  return (
    <GlassPanel padding="md" className="space-y-4">
      <div className="border-b border-[var(--border)] pb-3">
        <p className="text-xs font-bold uppercase tracking-widest text-[var(--accent-cyan)] mb-1">Why Was This Flagged?</p>
        <h3 className="text-lg font-bold text-[var(--text-primary)]">{data.name}</h3>
        <p className="font-mono text-xs text-[var(--text-secondary)]">{data.id}</p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <Stat label="Risk Score" value={`${(data.risk_score * 100).toFixed(1)} / 100`} highlight />
        <Stat label="Potential Exposure" value={formatCurrency(data.potential_exposure)} />
        <Stat label="Accounts" value={String(data.accounts_count)} />
        <Stat label="Shared Devices" value={String(data.shared_devices)} />
        <Stat label="Shared IPs" value={String(data.shared_ips)} />
        <Stat label="Transactions" value={String(data.transactions_count)} />
      </div>

      <div>
        <div className="flex justify-between text-xs mb-1">
          <span className="text-[var(--text-secondary)] font-semibold uppercase tracking-wider">Confidence</span>
          <span className="font-mono text-[var(--text-primary)]">{data.confidence}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-[var(--surface-hover)] overflow-hidden">
          <div className="h-full bg-[var(--accent-violet)] rounded-full transition-all duration-500" style={{ width: `${barWidth}%` }} />
        </div>
      </div>

      {data.structured_evidence && data.structured_evidence.length > 0 && (
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">Forensic Evidence</h4>
          <div className="space-y-2">
            {data.structured_evidence.map((ev, i) => {
              const isActive = ev.entities.some((e) => activeEntities.includes(e));
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onEvidenceClick?.(ev.entities)}
                  className={`w-full text-left p-3 rounded-lg border transition-all duration-200 ${
                    isActive
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/10"
                      : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <GlassBadge variant={severityVariant(ev.severity)}>{ev.type.replace(/_/g, " ")}</GlassBadge>
                    <AlertTriangle size={12} className="text-[var(--text-secondary)]" />
                  </div>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">{ev.explanation}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">Summary Indicators</h4>
        <ul className="space-y-1.5">
          {data.why_flagged.map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-[var(--text-primary)]">
              <CheckCircle2 size={14} className="text-[var(--color-low)] mt-0.5 shrink-0" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1">Detected Pattern</h4>
        <GlassBadge variant="violet">{data.detected_pattern}</GlassBadge>
      </div>

      {data.recommended_actions.length > 0 && (
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">Recommended Actions</h4>
          <div className="space-y-2">
            {data.recommended_actions.map((a) => (
              <div key={a.id} className="text-xs p-2 rounded border border-[var(--border)] bg-[var(--surface)]">
                <span className="font-mono text-[var(--text-primary)]">{a.action.replace(/_/g, " ")} — {a.entity_id}</span>
                <span className="text-[var(--text-secondary)] ml-2">({a.confidence.toFixed(0)}%)</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </GlassPanel>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`p-2 rounded-lg border bg-[var(--surface)] ${highlight ? "border-[var(--color-critical)]/40" : "border-[var(--border)]"}`}>
      <p className="text-[10px] uppercase text-[var(--text-secondary)]">{label}</p>
      <p className={`font-mono font-semibold ${highlight ? "text-[var(--color-critical)]" : "text-[var(--text-primary)]"}`}>{value}</p>
    </div>
  );
}
