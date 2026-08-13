"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, CheckCircle2, XCircle, Edit3 } from "lucide-react";
import { GlassBadge, GlassButton, GlassPanel } from "./ui/glass";
import { formatCurrency } from "../lib/theme";
import { processCountermeasures, rejectAllCountermeasures } from "../lib/api";

interface Countermeasure {
  id: string;
  action: string;
  entity_id: string;
  reason: string;
  confidence: number;
  estimated_impact: number;
  status: string;
}

type ApprovalMode = "approve" | "reject" | "modify" | null;

export default function CountermeasurePanel({
  investigationId,
  countermeasures,
  onUpdate,
}: {
  investigationId: string;
  countermeasures: Countermeasure[];
  onUpdate: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [processing, setProcessing] = useState(false);
  const [mode, setMode] = useState<ApprovalMode>(null);

  useEffect(() => {
    setSelected(new Set(countermeasures.map((c) => c.id)));
  }, [countermeasures]);

  const toggle = (id: string) => {
    setMode("modify");
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const riskLabel = (conf: number) => {
    if (conf >= 95) return { label: "CRITICAL", variant: "critical" as const };
    if (conf >= 85) return { label: "HIGH", variant: "high" as const };
    return { label: "MEDIUM", variant: "medium" as const };
  };

  const handleApprove = async () => {
    setProcessing(true);
    setMode("approve");
    const approved = Array.from(selected);
    const rejected = countermeasures.filter((c) => !selected.has(c.id)).map((c) => c.id);
    await processCountermeasures(investigationId, approved, rejected);
    setProcessing(false);
    onUpdate();
  };

  const handleRejectAll = async () => {
    setProcessing(true);
    setMode("reject");
    await rejectAllCountermeasures(investigationId);
    setProcessing(false);
    onUpdate();
  };

  if (countermeasures.length === 0) {
    return (
      <GlassPanel padding="md">
        <p className="text-sm text-[var(--text-secondary)]">No countermeasures recommended yet. Run the investigation first.</p>
      </GlassPanel>
    );
  }

  return (
    <GlassPanel padding="md">
      <div className="flex items-start gap-3 mb-4 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
        <ShieldAlert className="text-amber-500 shrink-0 mt-0.5" size={18} />
        <div>
          <h3 className="font-semibold text-[var(--text-primary)]">Countermeasure Recommendations</h3>
          <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1">
            HUMAN APPROVAL REQUIRED — AI recommends actions. A human analyst makes the final decision.
          </p>
          <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">
            No financial action is executed automatically by the AI system.
          </p>
        </div>
      </div>

      <div className="space-y-3 mb-4">
        {countermeasures.map((cm) => {
          const risk = riskLabel(cm.confidence);
          return (
            <label
              key={cm.id}
              className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all duration-200 ${
                selected.has(cm.id)
                  ? "border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/5"
                  : "border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]"
              }`}
            >
              <input
                type="checkbox"
                checked={selected.has(cm.id)}
                onChange={() => toggle(cm.id)}
                className="mt-1 accent-[var(--accent-primary)]"
                aria-label={`Select ${cm.action} for ${cm.entity_id}`}
              />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <p className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wide">
                    {cm.action.replace(/_/g, " ")}
                  </p>
                  <span className="font-mono text-sm text-[var(--accent-cyan)]">{cm.entity_id}</span>
                </div>
                <div className="flex flex-wrap gap-2 mb-2">
                  <GlassBadge variant={risk.variant}>Risk: {risk.label}</GlassBadge>
                  <GlassBadge variant="violet">Confidence: {cm.confidence.toFixed(0)}%</GlassBadge>
                  {cm.estimated_impact > 0 && (
                    <GlassBadge variant="medium">Impact: {formatCurrency(cm.estimated_impact)}</GlassBadge>
                  )}
                  {cm.status !== "PENDING" && (
                    <GlassBadge variant={cm.status === "EXECUTED" || cm.status === "APPROVED" ? "low" : "critical"}>
                      {cm.status}
                    </GlassBadge>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  <span className="font-semibold text-[var(--text-primary)]">Reason: </span>
                  {cm.reason}
                </p>
              </div>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2">
        <GlassButton variant="primary" onClick={handleApprove} disabled={processing || selected.size === 0}>
          <CheckCircle2 size={14} /> Approve Selected ({selected.size})
        </GlassButton>
        <GlassButton variant="secondary" onClick={() => { setMode("modify"); }} disabled={processing}>
          <Edit3 size={14} /> Modify Selection
        </GlassButton>
        <GlassButton variant="danger" onClick={handleRejectAll} disabled={processing}>
          <XCircle size={14} /> Reject All
        </GlassButton>
      </div>

      {mode && (
        <p className="text-xs text-[var(--text-secondary)] mt-3 font-mono">
          Mode: {mode.toUpperCase()} — awaiting analyst confirmation
        </p>
      )}
    </GlassPanel>
  );
}
