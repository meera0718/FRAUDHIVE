"use client";

import React from "react";
import { ShieldCheck, Cpu, Sparkles } from "lucide-react";

interface EvidenceItem {
  id: number;
  agent_name: string;
  finding: string;
  confidence: number;
  evidence_text: string;
  entities?: string[];
  created_at: string;
}

interface EvidencePanelProps {
  evidence: EvidenceItem[];
  riskScore: number;
  onEntityClick?: (entityId: string) => void;
  activeIndex?: number | null;
}

export default function EvidencePanel({ evidence, riskScore, onEntityClick, activeIndex }: EvidencePanelProps) {
  const renderInteractiveText = (text: string) => {
    const regex = /(ACC-[R0-9A-Z-]+|DEV-[R0-9A-Z-]+|IP-[R0-9A-Z-]+|MCH-[R0-9A-Z-]+|TXN-[0-9A-Z-]+)/g;
    const parts = text.split(regex);
    if (parts.length === 1) return text;

    return parts.map((part, idx) => {
      if (part.match(regex)) {
        let badgeColor = "bg-[var(--surface)] border-[var(--border)] text-[var(--text-primary)]";
        if (part.startsWith("ACC-")) badgeColor = "bg-blue-500/10 border-blue-500/30 text-blue-500";
        else if (part.startsWith("DEV-")) badgeColor = "bg-amber-500/10 border-amber-500/30 text-amber-500";
        else if (part.startsWith("IP-")) badgeColor = "bg-emerald-500/10 border-emerald-500/30 text-emerald-500";
        else if (part.startsWith("MCH-")) badgeColor = "bg-rose-500/10 border-rose-500/30 text-rose-500";
        else if (part.startsWith("TXN-")) badgeColor = "bg-violet-500/10 border-violet-500/30 text-violet-500";

        return (
          <button
            key={idx}
            type="button"
            onClick={() => onEntityClick?.(part)}
            className={`inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded font-mono text-xs border cursor-pointer hover:scale-105 active:scale-95 transition-all duration-150 focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${badgeColor}`}
          >
            {part}
          </button>
        );
      }
      return part;
    });
  };

  return (
    <div className="glass-panel rounded-xl p-5 border border-[var(--border)] flex flex-col h-full overflow-hidden min-h-[380px]">
      <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]">
        <div>
          <h3 className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheck className="text-[var(--accent-violet)]" size={18} /> Evidence Dossier
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">Structured AI reasoning logs and network findings</p>
        </div>
        <div className="text-right">
          <div className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold">Network Risk</div>
          <div className={`text-xl font-bold font-mono ${
            riskScore >= 0.85 ? "text-[var(--color-critical)]" : riskScore >= 0.5 ? "text-[var(--color-high)]" : "text-[var(--color-low)]"
          }`}>
            {(riskScore * 100).toFixed(1)}%
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pr-1 space-y-4 py-4 scrollbar-thin">
        {evidence.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center border border-dashed border-[var(--border)] rounded-lg p-5">
            <Cpu className="text-[var(--text-secondary)] animate-pulse mb-3" size={32} />
            <p className="text-sm text-[var(--text-secondary)]">No agent evidence compiled yet.</p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">Start the Autopilot to gather forensics.</p>
          </div>
        ) : (
          evidence.map((item, idx) => (
            <div
              key={item.id}
              className={`border rounded-lg p-4 relative overflow-hidden transition-all duration-200 ${
                activeIndex === idx
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/5"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <div className="absolute top-2 right-2 opacity-10">
                <Sparkles size={40} className="text-[var(--accent-violet)]" />
              </div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-mono tracking-widest text-[var(--accent-violet)] uppercase font-semibold bg-[var(--accent-violet)]/10 px-2 py-0.5 rounded border border-[var(--accent-violet)]/20">
                  {item.agent_name}
                </span>
                <span className="text-[10px] text-[var(--text-secondary)] font-mono">Conf: {item.confidence.toFixed(1)}%</span>
              </div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-2">{item.finding}</h4>
              <div className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-line bg-[var(--background)]/30 p-2.5 rounded border border-[var(--border)]">
                {renderInteractiveText(item.evidence_text)}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
